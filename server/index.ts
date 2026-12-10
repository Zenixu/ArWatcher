import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { prisma } from '../lib/db';
import { LOCAL_UPLOAD_SWEEP_INTERVAL_MS, LOCAL_UPLOAD_TTL_MS, ROOM_EXPIRY_HOURS } from '../lib/constants';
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
  roomSettingsSchema,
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
import type { ActiveRoom } from './room-manager';
import type { MediaRequestItem, SyncAction } from './types';


/**
 * Sends the host the members currently blocked from the room so a mistaken
 * kick can be undone without closing the room.
 *
 * @param socket Host socket that receives the list.
 * @param roomId Database id of the active room.
 */
async function sendKickedMembers(socket: Socket, roomId: string) {
  const rows = await prisma.roomMember.findMany({
    where: { roomId, kickedAt: { not: null } },
    select: { userId: true, user: { select: { displayName: true } } },
  });
  const members = rows
    .map((row) => ({ userId: row.userId, displayName: row.user.displayName }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  socket.emit('member:kicked:list', { members });
}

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
 * Switches a room to host-approved media and broadcasts the change to everyone.
 *
 * @param io Socket.io server instance.
 * @param socket Host socket used for validation errors.
 * @param room Active room to update.
 * @param rawUrl Candidate media URL from a request, upload, or queued item.
 * @returns True when the media switch succeeded.
 */
async function changeRoomMedia(
  io: Server,
  socket: Socket,
  room: ActiveRoom,
  rawUrl: string,
): Promise<boolean> {
  const classified = validateAndClassifyMediaUrl(rawUrl);
  if (!classified.ok) {
    socket.emit('room:error', { code: 'INVALID_MEDIA_URL', message: classified.message });
    return false;
  }

  const user = socket.data.user as SessionPayload;
  const nowMs = Date.now();
  const previousMediaUrl = room.mediaUrl;
  room.mediaUrl = classified.data.mediaUrl;
  room.mediaType = classified.data.mediaType;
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

  // Replaced uploads are session-scoped; drop the file and any queue/library entry pointing at it.
  const removedUploadUrl =
    previousMediaUrl !== room.mediaUrl && previousMediaUrl.startsWith('/api/media/')
      ? previousMediaUrl
      : null;
  if (removedUploadUrl) {
    await deleteUploadsByUrl([removedUploadUrl]);
    room.queue = room.queue.filter((item) => item.mediaUrl !== removedUploadUrl);
  }

  io.to(room.code).emit('media:changed', {
    mediaUrl: room.mediaUrl,
    mediaType: room.mediaType,
    by: user.displayName,
    removedMediaUrl: removedUploadUrl,
  });
  if (removedUploadUrl) {
    io.to(room.code).emit('queue:update', { queue: room.queue });
  }
  return true;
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

    await sendKickedMembers(socket, room.roomId);
    io.to(room.code).emit('presence:update', { members: serializeOnlineMembers(room) });
  });

  socket.on('member:kicked:list', async () => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user) return;
    const room = getActiveRoom(roomCode);
    if (!room || room.hostId !== user.userId) return;
    await sendKickedMembers(socket, room.roomId);
  });

  socket.on('member:unkick', async (payload: { targetUserId?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.targetUserId !== 'string') return;
    const room = getActiveRoom(roomCode);
    if (!room || room.hostId !== user.userId) return;
    await prisma.roomMember.updateMany({
      where: { roomId: room.roomId, userId: payload.targetUserId, kickedAt: { not: null } },
      data: { kickedAt: null },
    });
    await sendKickedMembers(socket, room.roomId);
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

    if (!ctx.room.allowRequests) {
      socket.emit('room:error', { code: 'REQUESTS_DISABLED', message: 'Host sedang menonaktifkan request tonton' });
      return;
    }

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

    const item: MediaRequestItem = {
      id: randomUUID(),
      userId: ctx.user.userId,
      displayName: ctx.user.displayName,
      mediaUrl: classified.data.mediaUrl,
      mediaType: classified.data.mediaType,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    ctx.room.queue.push(item);
    io.to(ctx.room.code).emit('queue:update', { queue: ctx.room.queue });
    socket.emit('media:request:queued', { message: 'Request masuk antrean' });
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
    const queued = room.queue.find((item) => item.id === requestId);
    if (!queued) return;

    if (!payload.accept) {
      queued.status = 'rejected';
      io.to(room.code).emit('queue:update', { queue: room.queue });
      io.to(room.code).emit('media:request:resolved', { requestId, accepted: false });
      return;
    }

    const changed = await changeRoomMedia(io, socket, room, String(payload.mediaUrl ?? ''));
    if (!changed) return;

    queued.status = 'accepted';
    io.to(room.code).emit('queue:update', { queue: room.queue });
    io.to(room.code).emit('media:request:resolved', { requestId, accepted: true });
  });

  socket.on('media:set', async (payload: { mediaUrl?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.mediaUrl !== 'string') return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;
    await changeRoomMedia(io, socket, room, payload.mediaUrl);
  });

  socket.on('queue:next', (payload: { requestId?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user || typeof payload?.requestId !== 'string') return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;

    const queued = room.queue.find((item) => item.id === payload.requestId);
    if (!queued || queued.status !== 'pending') return;
    queued.status = 'accepted';
    io.to(room.code).emit('queue:update', { queue: room.queue });
  });

  socket.on('queue:advance', async () => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user) return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;

    const next = room.queue.find(
      (item) => item.status === 'accepted' && item.mediaUrl !== room.mediaUrl,
    );
    if (!next) return;

    const changed = await changeRoomMedia(io, socket, room, next.mediaUrl);
    if (changed) io.to(room.code).emit('queue:update', { queue: room.queue });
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

  socket.on('room:update', async (payload: { title?: unknown; allowRequests?: unknown }) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user) return;

    const parsed = roomSettingsSchema.safeParse(payload ?? {});
    if (!parsed.success) return;
    if (Object.keys(parsed.data).length === 0) return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;

    room.title = parsed.data.title ?? room.title;
    room.allowRequests = parsed.data.allowRequests ?? room.allowRequests;
    await prisma.room.update({
      where: { id: room.roomId },
      data: { title: room.title, allowRequests: room.allowRequests },
    });
    io.to(room.code).emit('room:settings', {
      title: room.title,
      allowRequests: room.allowRequests,
    });
  });

  socket.on('room:extend', async () => {
    const roomCode = socket.data.roomCode as string | undefined;
    const user = socket.data.user as SessionPayload | undefined;
    if (!roomCode || !user) return;

    const room = getActiveRoom(roomCode);
    if (!room || room.status !== 'active' || room.hostId !== user.userId) return;

    room.expiresAt = new Date(room.expiresAt.getTime() + ROOM_EXPIRY_HOURS * 60 * 60 * 1000);
    await prisma.room.update({ where: { id: room.roomId }, data: { expiresAt: room.expiresAt } });
    io.to(room.code).emit('room:extended', { expiresAt: room.expiresAt.toISOString() });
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
