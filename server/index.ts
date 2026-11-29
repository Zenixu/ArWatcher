import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { prisma } from '../lib/db';
import { CAPTION_LANGUAGE_PATTERN, LOCAL_UPLOAD_SWEEP_INTERVAL_MS, LOCAL_UPLOAD_TTL_MS } from '../lib/constants';
import { deleteUploadsByUrl, sweepOldUploads } from '../lib/local-media';
import { checkRateLimit } from '../lib/rate-limit';
import type { SessionPayload } from '../lib/session';
import { verifySocketToken } from '../lib/socket-token';
import {
  bookmarkNoteSchema,
  chatBodySchema,
  emojiSchema,
  isLocalSubtitleUrl,
  roomCodeSchema,
  validateAndClassifyMediaUrl,
} from '../lib/validation';
import {
  getActiveRoom,
  handleHostSync,
  handleRoomClose,
  handleRoomJoin,
  handleSocketLeave,
  serializeOnlineMembers,
} from './room-manager';
import type { SyncAction } from './types';

const SOCKET_PORT = Number(process.env.SOCKET_PORT || 3001);
const ALLOWED_ORIGIN = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

/**
 * Validates that the emitting socket belongs to an active, non-muted member inside its joined room.
 *
 * @param socket Emitting Socket.io socket.
 * @returns Room context or null after emitting room:error.
 */
function requireUnmutedRoomMember(socket: Socket) {
  const roomCode = socket.data.roomCode as string | undefined;
  const user = socket.data.user as SessionPayload | undefined;
  if (!roomCode || !user) return null;

  const room = getActiveRoom(roomCode);
  if (!room || room.status !== 'active') return null;

  const member = room.onlineUsers.get(user.userId);
  if (!member) return null;

  if (member.isMuted) {
    socket.emit('room:error', {
      code: 'USER_MUTED',
      message: 'Anda sedang di-mute oleh host',
    });
    return null;
  }

  return { room, user, member };
}

/**
 * Registers chat, reaction, bookmark CRUD, and moderation handlers on a connected socket.
 *
 * @param io Socket.io server instance.
 * @param socket Authenticated client socket.
 */
function registerRoomFeatureHandlers(io: Server, socket: Socket): void {
  socket.on('chat:send', async (payload: { body?: unknown }) => {
    const ctx = requireUnmutedRoomMember(socket);
    if (!ctx) return;

    const rate = checkRateLimit(`chat:${ctx.room.code}:${ctx.user.userId}`, 1, 1000);
    if (!rate.allowed) {
      socket.emit('room:error', { code: 'RATE_LIMITED', message: 'Pesan terlalu cepat' });
      return;
    }

    const parsed = chatBodySchema.safeParse(payload?.body);
    if (!parsed.success) {
      socket.emit('room:error', { code: 'INVALID_INPUT', message: parsed.error.issues[0]?.message ?? 'Pesan tidak valid' });
      return;
    }

    const message = await prisma.message.create({
      data: { roomId: ctx.room.roomId, userId: ctx.user.userId, body: parsed.data },
      include: { user: { select: { displayName: true } } },
    });

    io.to(ctx.room.code).emit('chat:new', {
      message: {
        id: message.id,
        userId: message.userId,
        displayName: message.user.displayName,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      },
    });
  });

  socket.on('reaction:send', (payload: { emoji?: unknown }) => {
    const ctx = requireUnmutedRoomMember(socket);
    if (!ctx) return;

    const rate = checkRateLimit(`react:${ctx.room.code}:${ctx.user.userId}`, 5, 1000);
    if (!rate.allowed) return;

    const parsed = emojiSchema.safeParse(payload?.emoji);
    if (!parsed.success) return;

    io.to(ctx.room.code).emit('reaction:new', { emoji: parsed.data, userId: ctx.user.userId });
  });

  socket.on('mark:add', async (payload: { positionSec?: unknown; note?: unknown }) => {
    const ctx = requireUnmutedRoomMember(socket);
    if (!ctx) return;

    const rate = checkRateLimit(`mark:${ctx.room.code}:${ctx.user.userId}`, 1, 3000);
    if (!rate.allowed) {
      socket.emit('room:error', { code: 'RATE_LIMITED', message: 'Tunggu 3 detik sebelum menambah penanda lagi' });
      return;
    }

    const parsedNote = bookmarkNoteSchema.safeParse(payload?.note);
    if (!parsedNote.success) {
      socket.emit('room:error', { code: 'INVALID_INPUT', message: parsedNote.error.issues[0]?.message ?? 'Catatan tidak valid' });
      return;
    }

    const pos = typeof payload?.positionSec === 'number' && Number.isFinite(payload.positionSec) && payload.positionSec >= 0
      ? Number(payload.positionSec.toFixed(2))
      : 0;

    const bookmark = await prisma.bookmark.create({
      data: {
        roomId: ctx.room.roomId,
        userId: ctx.user.userId,
        positionSec: pos,
        note: parsedNote.data,
      },
      include: { user: { select: { displayName: true } } },
    });

    io.to(ctx.room.code).emit('mark:new', {
      bookmark: {
        id: bookmark.id,
        userId: bookmark.userId,
        displayName: bookmark.user.displayName,
        positionSec: bookmark.positionSec,
        note: bookmark.note,
        createdAt: bookmark.createdAt.toISOString(),
        updatedAt: bookmark.updatedAt.toISOString(),
      },
    });
  });

  socket.on('mark:update', async (payload: { bookmarkId?: unknown; note?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.bookmarkId !== 'string') return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active') return;

    const parsedNote = bookmarkNoteSchema.safeParse(payload.note);
    if (!parsedNote.success) {
      socket.emit('room:error', { code: 'INVALID_INPUT', message: parsedNote.error.issues[0]?.message ?? 'Catatan tidak valid' });
      return;
    }

    const existing = await prisma.bookmark.findUnique({ where: { id: payload.bookmarkId } });
    if (!existing || existing.roomId !== room.roomId) return;
    if (existing.userId !== user.userId && room.hostId !== user.userId) {
      socket.emit('room:error', { code: 'FORBIDDEN', message: 'Hanya pembuat penanda atau host yang boleh mengubah' });
      return;
    }

    const updated = await prisma.bookmark.update({
      where: { id: existing.id },
      data: { note: parsedNote.data },
      include: { user: { select: { displayName: true } } },
    });

    io.to(room.code).emit('mark:updated', {
      bookmark: {
        id: updated.id,
        userId: updated.userId,
        displayName: updated.user.displayName,
        positionSec: updated.positionSec,
        note: updated.note,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  });

  socket.on('mark:delete', async (payload: { bookmarkId?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.bookmarkId !== 'string') return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active') return;

    const existing = await prisma.bookmark.findUnique({ where: { id: payload.bookmarkId } });
    if (!existing || existing.roomId !== room.roomId) return;
    if (existing.userId !== user.userId && room.hostId !== user.userId) {
      socket.emit('room:error', { code: 'FORBIDDEN', message: 'Hanya pembuat penanda atau host yang boleh menghapus' });
      return;
    }

    await prisma.bookmark.delete({ where: { id: existing.id } });
    io.to(room.code).emit('mark:deleted', { bookmarkId: existing.id });
  });

  socket.on('member:kick', async (payload: { targetUserId?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.targetUserId !== 'string') return;

    const room = getActiveRoom(roomCode);
    if (!room || room.hostId !== user.userId || payload.targetUserId === room.hostId) return;

    await prisma.roomMember.updateMany({
      where: { roomId: room.roomId, userId: payload.targetUserId },
      data: { kickedAt: new Date() },
    });

    const targetOnline = room.onlineUsers.get(payload.targetUserId);
    if (targetOnline) {
      const targetSocket = io.sockets.sockets.get(targetOnline.socketId);
      if (targetSocket) {
        targetSocket.emit('room:kicked', { reason: 'Anda dikeluarkan oleh host' });
        await targetSocket.leave(room.code);
        targetSocket.data.roomCode = undefined;
      }
      room.onlineUsers.delete(payload.targetUserId);
    }

    io.to(room.code).emit('presence:update', { members: serializeOnlineMembers(room) });
  });

  socket.on('member:mute', async (payload: { targetUserId?: unknown; muted?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.targetUserId !== 'string' || typeof payload?.muted !== 'boolean') {
      return;
    }

    const room = getActiveRoom(roomCode);
    if (!room || room.hostId !== user.userId || payload.targetUserId === room.hostId) return;

    await prisma.roomMember.updateMany({
      where: { roomId: room.roomId, userId: payload.targetUserId },
      data: { isMuted: payload.muted },
    });

    const targetOnline = room.onlineUsers.get(payload.targetUserId);
    if (targetOnline) {
      targetOnline.isMuted = payload.muted;
      io.to(targetOnline.socketId).emit('room:muted', { muted: payload.muted });
    }

    io.to(room.code).emit('presence:update', { members: serializeOnlineMembers(room) });
  });

  socket.on('media:request', (payload: { mediaUrl?: unknown }) => {
    const ctx = requireUnmutedRoomMember(socket);
    if (!ctx) return;

    const rate = checkRateLimit(`media-request:${ctx.room.code}:${ctx.user.userId}`, 1, 5000);
    if (!rate.allowed) {
      socket.emit('room:error', { code: 'RATE_LIMITED', message: 'Tunggu 5 detik sebelum mengirim request lagi' });
      return;
    }

    const classified = validateAndClassifyMediaUrl(String(payload?.mediaUrl ?? ''));
    if (!classified.ok) {
      socket.emit('room:error', { code: 'INVALID_MEDIA_URL', message: classified.message });
      return;
    }

    const hostSocketId = ctx.room.onlineUsers.get(ctx.room.hostId)?.socketId;
    if (!hostSocketId) {
      socket.emit('room:error', { code: 'HOST_OFFLINE', message: 'Host sedang tidak terhubung' });
      return;
    }

    io.to(hostSocketId).emit('media:request', {
      id: randomUUID(),
      userId: ctx.user.userId,
      displayName: ctx.user.displayName,
      mediaUrl: classified.data.mediaUrl,
      mediaType: classified.data.mediaType,
      createdAt: new Date().toISOString(),
    });
    socket.emit('media:request:queued', { message: 'Request terkirim ke host' });
  });

  socket.on('media:decision', async (payload: {
    requestId?: unknown;
    mediaUrl?: unknown;
    accept?: unknown;
  }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.requestId !== 'string' || typeof payload?.accept !== 'boolean') return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;

    const requestId = payload.requestId;
    if (!payload.accept) {
      io.to(room.code).emit('media:request:resolved', { requestId, accepted: false });
      return;
    }

    const classified = validateAndClassifyMediaUrl(String(payload.mediaUrl ?? ''));
    if (!classified.ok) {
      socket.emit('room:error', { code: 'INVALID_MEDIA_URL', message: classified.message });
      return;
    }

    const nowMs = Date.now();
    const previousMediaUrl = room.mediaUrl;
    room.mediaUrl = classified.data.mediaUrl;
    room.mediaType = classified.data.mediaType;
    room.captionLanguageCode = null;
    room.isPlaying = false;
    room.positionSec = 0;
    room.positionUpdatedAtMs = nowMs;

    await prisma.room.update({
      where: { id: room.roomId },
      data: {
        mediaUrl: room.mediaUrl,
        mediaType: room.mediaType,
        isPlaying: false,
        positionSec: 0,
        positionUpdatedAt: new Date(nowMs),
      },
    });

    // The replaced movie is session-scoped, so drop its file as soon as the room switches away.
    if (previousMediaUrl !== room.mediaUrl) {
      await deleteUploadsByUrl([previousMediaUrl]);
    }

    io.to(room.code).emit('media:request:resolved', { requestId, accepted: true });
    io.to(room.code).emit('media:changed', {
      mediaUrl: room.mediaUrl,
      mediaType: room.mediaType,
      by: user.displayName,
    });
    io.to(room.code).emit('caption:changed', { languageCode: null });
  });

  socket.on('subtitle:set', async (payload: { subtitleUrl?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.subtitleUrl !== 'string') return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;
    if (!isLocalSubtitleUrl(payload.subtitleUrl)) {
      socket.emit('room:error', { code: 'INVALID_SUBTITLE', message: 'Subtitle harus berasal dari upload lokal' });
      return;
    }

    const previousSubtitleUrl = room.subtitleUrl;
    room.subtitleUrl = payload.subtitleUrl;
    if (previousSubtitleUrl && previousSubtitleUrl !== room.subtitleUrl) {
      await deleteUploadsByUrl([previousSubtitleUrl]);
    }
    io.to(room.code).emit('subtitle:changed', {
      subtitleUrl: room.subtitleUrl,
      by: user.displayName,
    });
  });

  socket.on('caption:set', (payload: { languageCode?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    const languageCode = payload?.languageCode;
    if (!roomCode || !user) return;
    if (languageCode !== null &&
      (typeof languageCode !== 'string' || !CAPTION_LANGUAGE_PATTERN.test(languageCode))) return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;

    room.captionLanguageCode = languageCode as string | null;
    io.to(room.code).emit('caption:changed', { languageCode: room.captionLanguageCode });
  });
}

/**
 * Starts the standalone Socket.io HTTP server on the configured port.
 *
 * @param port TCP port to listen on.
 * @returns Running HTTP and Socket.io server handles.
 */
export function createSocketServer(port = SOCKET_PORT) {
  const httpServer = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'arwatcher-socket' }));
  });

  const io = new Server(httpServer, {
    cors: {
      origin: ALLOWED_ORIGIN,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      return next(new Error('UNAUTHORIZED'));
    }
    const user = await verifySocketToken(token);
    if (!user) {
      return next(new Error('UNAUTHORIZED'));
    }
    socket.data.user = user;
    return next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as SessionPayload;

    socket.on('clock:ping', (payload: { t0?: unknown }) => {
      const t0 = typeof payload?.t0 === 'number' ? payload.t0 : Date.now();
      socket.emit('clock:pong', { t0, serverTime: Date.now() });
    });

    socket.on('room:join', async (payload: { code?: unknown }) => {
      const parsed = roomCodeSchema.safeParse(payload?.code);
      if (!parsed.success) {
        socket.emit('room:error', { code: 'ROOM_NOT_FOUND', message: 'Kode room tidak valid' });
        return;
      }
      await handleRoomJoin(io, socket, user, parsed.data);
    });

    socket.on('sync:action', async (payload: { action?: unknown; positionSec?: unknown }) => {
      const action = payload?.action;
      if (action !== 'play' && action !== 'pause' && action !== 'seek') return;
      await handleHostSync(io, socket, action as SyncAction, Number(payload?.positionSec ?? 0));
    });

    socket.on('sync:heartbeat', async (payload: { positionSec?: unknown }) => {
      await handleHostSync(io, socket, 'heartbeat', Number(payload?.positionSec ?? 0));
    });

    socket.on('room:close', async () => {
      await handleRoomClose(io, socket);
    });

    socket.on('room:leave', async () => {
      await handleSocketLeave(io, socket);
    });

    socket.on('disconnect', async () => {
      await handleSocketLeave(io, socket);
    });

    registerRoomFeatureHandlers(io, socket);
  });

  httpServer.listen(port, () => {
    console.info(`ArWatcher Socket.io server listening on port ${port}`);
  });

  // Session files are disposable: remove leftovers from crashed rooms without waiting for a close event.
  void sweepOldUploads(LOCAL_UPLOAD_TTL_MS).catch(() => undefined);
  const sweepTimer = setInterval(() => {
    void sweepOldUploads(LOCAL_UPLOAD_TTL_MS).catch(() => undefined);
  }, LOCAL_UPLOAD_SWEEP_INTERVAL_MS);
  sweepTimer.unref();
  httpServer.on('close', () => clearInterval(sweepTimer));

  return { httpServer, io };
}

const isMainModule = process.argv[1]?.endsWith('server/index.ts') || process.argv[1]?.endsWith('server/index.js');
if (isMainModule) {
  createSocketServer();
}
