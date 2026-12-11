import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { prisma } from '../../lib/shared/db';
import { ROOM_EXPIRY_HOURS } from '../../lib/shared/constants';
import { deleteUploadsByUrl } from '../../lib/media/local-media';
import { checkRateLimit } from '../../lib/room/rate-limit';
import type { SessionPayload } from '../../lib/auth/session';
import {
  bookmarkNoteSchema,
  chatBodySchema,
  emojiSchema,
  isLocalSubtitleUrl,
  roomSettingsSchema,
  validateAndClassifyMediaUrl,
} from '../../lib/room/validation';
import { getActiveRoom, serializeOnlineMembers } from './manager';
import { requireUnmutedRoomMember, sendKickedMembers } from './access';
import { changeRoomMedia } from './media-change';
import type { MediaRequestItem } from '../types';
/**
 * Registers chat, reaction, bookmark CRUD, and moderation handlers on a connected socket.
 *
 * @param io Socket.io server instance.
 * @param socket Authenticated client socket.
 */
export function registerRoomFeatureHandlers(io: Server, socket: Socket): void {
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

    // Host accepted a request: play it right away instead of asking for a second click.
    const changed = await changeRoomMedia(io, socket, room, String(payload.mediaUrl ?? ''), {
      autoPlay: true,
    });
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
    await changeRoomMedia(io, socket, room, payload.mediaUrl, { autoPlay: true });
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

    // Auto-advance keeps the room watching without another host click.
    const changed = await changeRoomMedia(io, socket, room, next.mediaUrl, { autoPlay: true });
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
