import type { Server, Socket } from 'socket.io';
import {
  DB_PERSIST_DEBOUNCE_MS,
  HOST_DISCONNECT_GRACE_MS,
  MESSAGES_PAGE_SIZE,
  ROOM_EXPIRY_HOURS,
} from '../../lib/shared/constants';
import { prisma } from '../../lib/shared/db';
import { deleteUploadsByUrl } from '../../lib/media/local-media';
import { findRoomWithExpiryByCode, getRoomMembership } from '../../lib/room/room-service';
import type { SessionPayload } from '../../lib/auth/session';
import type { MediaRequestItem, OnlineMember, RoomStateSnapshot, SyncAction } from '../types';

export type ActiveRoom = {
  roomId: string;
  code: string;
  hostId: string;
  title: string | null;
  allowRequests: boolean;
  mediaUrl: string;
  mediaType: 'youtube' | 'mp4' | 'hls';
  subtitleUrl: string | null;
  status: 'active' | 'closed';
  expiresAt: Date;
  queue: MediaRequestItem[];
  isPlaying: boolean;
  positionSec: number;
  positionUpdatedAtMs: number;
  hostOnline: boolean;
  hostDisconnectTimer: NodeJS.Timeout | null;
  persistTimer: NodeJS.Timeout | null;
  onlineUsers: Map<string, OnlineMember>;
};

const activeRooms = new Map<string, ActiveRoom>();

/**
 * Computes the current authoritative playback position in memory without DB reads.
 *
 * @param room Active in-memory room state.
 * @param nowMs Current server timestamp in ms.
 * @returns Extrapolated playback position in seconds.
 */
export function getAuthoritativePositionSec(room: ActiveRoom, nowMs = Date.now()): number {
  if (!room.isPlaying) return Math.max(0, room.positionSec);
  const elapsedSec = Math.max(0, (nowMs - room.positionUpdatedAtMs) / 1000);
  return Math.max(0, room.positionSec + elapsedSec);
}

/**
 * Persists the current in-memory room playback state to PostgreSQL.
 *
 * @param room Active in-memory room state.
 */
export async function persistRoomPlayback(room: ActiveRoom): Promise<void> {
  const nowMs = Date.now();
  const pos = getAuthoritativePositionSec(room, nowMs);
  await prisma.room.update({
    where: { id: room.roomId },
    data: {
      isPlaying: room.isPlaying,
      positionSec: pos,
      positionUpdatedAt: new Date(nowMs),
      status: room.status,
    },
  });
}

/**
 * Schedules a debounced DB write for heartbeat updates to avoid writing every 3 seconds.
 *
 * @param room Active in-memory room state.
 */
export function scheduleDebouncedPersist(room: ActiveRoom): void {
  if (room.persistTimer) return;
  room.persistTimer = setTimeout(() => {
    room.persistTimer = null;
    void persistRoomPlayback(room).catch((error) => {
      console.error('Failed debounced room persist:', error);
    });
  }, DB_PERSIST_DEBOUNCE_MS);
}

/**
 * Flushes any pending debounced DB write immediately.
 *
 * @param room Active in-memory room state.
 */
export async function flushPersist(room: ActiveRoom): Promise<void> {
  if (room.persistTimer) {
    clearTimeout(room.persistTimer);
    room.persistTimer = null;
  }
  await persistRoomPlayback(room);
}

/**
 * Loads an active room from memory or falls back to PostgreSQL after a socket server restart.
 *
 * @param rawCode 6-character room code.
 * @returns ActiveRoom or error reason string.
 */
export async function getOrLoadActiveRoom(
  rawCode: string,
): Promise<{ ok: true; room: ActiveRoom } | { ok: false; code: string; message: string }> {
  const code = rawCode.toUpperCase();
  const cached = activeRooms.get(code);
  if (cached) {
    if (cached.status === 'closed' || Date.now() > cached.expiresAt.getTime()) {
      cached.status = 'closed';
      cached.isPlaying = false;
      activeRooms.delete(code);
      return { ok: false, code: 'ROOM_CLOSED', message: 'Room sudah ditutup' };
    }
    return { ok: true, room: cached };
  }

  const dbRoom = await findRoomWithExpiryByCode(code);
  if (!dbRoom) {
    return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room tidak ditemukan' };
  }
  if (dbRoom.status === 'closed') {
    return { ok: false, code: 'ROOM_CLOSED', message: 'Room sudah ditutup' };
  }

  // Cold-start fallback from DB when socket server had no in-memory state.
  const loaded: ActiveRoom = {
    roomId: dbRoom.id,
    code: dbRoom.code,
    hostId: dbRoom.hostId,
    title: dbRoom.title,
    allowRequests: dbRoom.allowRequests,
    mediaUrl: dbRoom.mediaUrl,
    mediaType: dbRoom.mediaType,
    subtitleUrl: null,
    status: dbRoom.status,
    expiresAt: dbRoom.expiresAt,
    queue: [],
    isPlaying: dbRoom.isPlaying,
    positionSec: dbRoom.positionSec,
    positionUpdatedAtMs: dbRoom.positionUpdatedAt.getTime(),
    hostOnline: false,
    hostDisconnectTimer: null,
    persistTimer: null,
    onlineUsers: new Map(),
  };

  activeRooms.set(code, loaded);
  return { ok: true, room: loaded };
}

/**
 * Returns serializable presence member list without socket internals.
 *
 * @param room Active room state.
 * @returns Array of online members sorted with host first.
 */
export function serializeOnlineMembers(room: ActiveRoom) {
  return Array.from(room.onlineUsers.values())
    .map(({ userId, displayName, role, isMuted }) => ({
      userId,
      displayName,
      role,
      isMuted,
    }))
    .sort((a, b) => (a.role === b.role ? a.displayName.localeCompare(b.displayName) : a.role === 'host' ? -1 : 1));
}

/**
 * Handles joining a Socket.io room, enforcing membership, duplicate-tab kick, and initial room:state emission.
 *
 * @param io Socket.io server instance.
 * @param socket Joining client socket.
 * @param user Authenticated user from socket handshake token.
 * @param code Validated 6-character room code.
 */
export async function handleRoomJoin(
  io: Server,
  socket: Socket,
  user: SessionPayload,
  code: string,
): Promise<void> {
  const loaded = await getOrLoadActiveRoom(code);
  if (!loaded.ok) {
    socket.emit('room:error', { code: loaded.code, message: loaded.message });
    return;
  }

  const room = loaded.room;
  const membership = await getRoomMembership(room.roomId, user.userId);
  if (!membership) {
    socket.emit('room:error', { code: 'FORBIDDEN', message: 'Gabung room lewat halaman join terlebih dahulu' });
    return;
  }
  if (membership.kickedAt) {
    socket.emit('room:error', { code: 'ROOM_KICKED', message: 'Anda telah dikeluarkan dari room ini' });
    return;
  }

  // A room lives 24h after the last visit, not 24h after creation.
  const renewedExpiry = new Date(Date.now() + ROOM_EXPIRY_HOURS * 60 * 60 * 1000);
  if (renewedExpiry.getTime() > room.expiresAt.getTime()) {
    room.expiresAt = renewedExpiry;
    void prisma.room
      .update({ where: { id: room.roomId }, data: { expiresAt: renewedExpiry } })
      .catch(() => undefined);
  }

  // Enforce single active tab per user inside a room: latest socket wins.
  const existing = room.onlineUsers.get(user.userId);
  if (existing && existing.socketId !== socket.id) {
    const oldSocket = io.sockets.sockets.get(existing.socketId);
    if (oldSocket) {
      oldSocket.emit('room:error', {
        code: 'DUPLICATE_SESSION',
        message: 'Sesi room dibuka di tab lain',
      });
      await oldSocket.leave(room.code);
      oldSocket.data.roomCode = undefined;
    }
  }

  await socket.join(room.code);
  socket.data.roomCode = room.code;

  const memberEntry: OnlineMember = {
    userId: user.userId,
    displayName: user.displayName,
    role: membership.role,
    isMuted: membership.isMuted,
    socketId: socket.id,
  };
  room.onlineUsers.set(user.userId, memberEntry);

  if (user.userId === room.hostId) {
    if (room.hostDisconnectTimer) {
      clearTimeout(room.hostDisconnectTimer);
      room.hostDisconnectTimer = null;
    }
    room.hostOnline = true;
    io.to(room.code).emit('room:host_status', { online: true, autoPaused: false });
  }

  const [recentMessagesDesc, bookmarks] = await Promise.all([
    prisma.message.findMany({
      where: { roomId: room.roomId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: MESSAGES_PAGE_SIZE,
      include: { user: { select: { displayName: true } } },
    }),
    prisma.bookmark.findMany({
      where: { roomId: room.roomId },
      orderBy: [{ positionSec: 'asc' }, { createdAt: 'asc' }],
      include: { user: { select: { displayName: true } } },
    }),
  ]);

  const nowMs = Date.now();
  const snapshot: RoomStateSnapshot = {
    code: room.code,
    hostId: room.hostId,
    title: room.title,
    allowRequests: room.allowRequests,
    mediaUrl: room.mediaUrl,
    mediaType: room.mediaType,
    subtitleUrl: room.subtitleUrl,
    status: room.status,
    queue: room.queue,
    isPlaying: room.isPlaying,
    positionSec: getAuthoritativePositionSec(room, nowMs),
    expiresAt: room.expiresAt.toISOString(),
  };

  socket.emit('room:state', {
    room: snapshot,
    members: serializeOnlineMembers(room),
    messages: recentMessagesDesc.reverse().map((m) => ({
      id: m.id,
      userId: m.userId,
      displayName: m.user.displayName,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
    })),
    bookmarks: bookmarks.map((b) => ({
      id: b.id,
      userId: b.userId,
      displayName: b.user.displayName,
      positionSec: b.positionSec,
      note: b.note,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    })),
    hostOnline: room.hostOnline,
    serverTime: nowMs,
  });

  io.to(room.code).emit('presence:update', { members: serializeOnlineMembers(room) });
}

/**
 * Handles host playback sync actions and heartbeats using in-memory room authority.
 *
 * @param io Socket.io server instance.
 * @param socket Emitting socket.
 * @param action Playback sync action type.
 * @param positionSec Host's reported playback position in seconds.
 */
export async function handleHostSync(
  io: Server,
  socket: Socket,
  action: SyncAction,
  positionSec: number,
): Promise<void> {
  const roomCode = socket.data.roomCode as string | undefined;
  const user = socket.data.user as SessionPayload | undefined;
  if (!roomCode || !user) return;

  const room = activeRooms.get(roomCode);
  if (!room || room.status !== 'active') return;
  if (room.hostId !== user.userId) {
    socket.emit('room:error', { code: 'HOST_ONLY', message: 'Hanya host yang mengontrol playback' });
    return;
  }

  const safePos = Number.isFinite(positionSec) && positionSec >= 0 ? positionSec : 0;
  const nowMs = Date.now();

  if (action === 'play') room.isPlaying = true;
  if (action === 'pause') room.isPlaying = false;
  room.positionSec = safePos;
  room.positionUpdatedAtMs = nowMs;

  const payload = {
    action,
    isPlaying: room.isPlaying,
    positionSec: safePos,
    serverTime: nowMs,
    hostId: room.hostId,
  };

  socket.to(room.code).emit('sync:state', payload);
  socket.emit('sync:ack', { action, serverTime: nowMs });

  if (action === 'pause' || action === 'seek') {
    await flushPersist(room);
  } else {
    scheduleDebouncedPersist(room);
  }
}

/**
 * Handles leaving or disconnecting from a room, triggering host auto-pause grace timer when needed.
 *
 * @param io Socket.io server instance.
 * @param socket Leaving or disconnecting socket.
 */
export async function handleSocketLeave(io: Server, socket: Socket): Promise<void> {
  const roomCode = socket.data.roomCode as string | undefined;
  const user = socket.data.user as SessionPayload | undefined;
  if (!roomCode || !user) return;

  const room = activeRooms.get(roomCode);
  socket.data.roomCode = undefined;
  await socket.leave(roomCode);
  if (!room) return;

  const current = room.onlineUsers.get(user.userId);
  if (!current || current.socketId !== socket.id) return;

  room.onlineUsers.delete(user.userId);
  io.to(room.code).emit('presence:update', { members: serializeOnlineMembers(room) });

  // Empty room keeps its 24h window so it can be reopened later the same day.
  if (room.onlineUsers.size === 0 && room.status === 'active') {
    const renewedExpiry = new Date(Date.now() + ROOM_EXPIRY_HOURS * 60 * 60 * 1000);
    room.expiresAt = renewedExpiry;
    void prisma.room
      .update({ where: { id: room.roomId }, data: { expiresAt: renewedExpiry } })
      .catch(() => undefined);
  }

  if (user.userId === room.hostId && room.status === 'active') {
    room.hostOnline = false;
    io.to(room.code).emit('room:host_status', { online: false, autoPaused: false });

    if (!room.hostDisconnectTimer) {
      room.hostDisconnectTimer = setTimeout(() => {
        room.hostDisconnectTimer = null;
        if (room.hostOnline || room.status !== 'active') return;
        const nowMs = Date.now();
        room.positionSec = getAuthoritativePositionSec(room, nowMs);
        room.isPlaying = false;
        room.positionUpdatedAtMs = nowMs;
        void flushPersist(room).catch((err) => console.error('Auto-pause persist failed:', err));
        io.to(room.code).emit('sync:state', {
          action: 'pause',
          isPlaying: false,
          positionSec: room.positionSec,
          serverTime: nowMs,
          hostId: room.hostId,
        });
        io.to(room.code).emit('room:host_status', { online: false, autoPaused: true });
      }, HOST_DISCONNECT_GRACE_MS);
    }
  }
}

/**
 * Closes an active room permanently on host request, pausing playback and notifying all participants.
 *
 * @param io Socket.io server instance.
 * @param socket Host socket.
 */
export async function handleRoomClose(io: Server, socket: Socket): Promise<void> {
  const roomCode = socket.data.roomCode as string | undefined;
  const user = socket.data.user as SessionPayload | undefined;
  if (!roomCode || !user) return;

  const room = activeRooms.get(roomCode);
  if (!room) return;
  if (room.hostId !== user.userId) {
    socket.emit('room:error', { code: 'HOST_ONLY', message: 'Hanya host yang dapat menutup room' });
    return;
  }

  if (room.hostDisconnectTimer) {
    clearTimeout(room.hostDisconnectTimer);
    room.hostDisconnectTimer = null;
  }
  room.positionSec = getAuthoritativePositionSec(room);
  room.isPlaying = false;
  room.status = 'closed';
  await flushPersist(room);

  io.to(room.code).emit('room:closed', { closedAt: new Date().toISOString() });
  activeRooms.delete(room.code);

  // Room files are session-scoped: closing the room must not leave movies on the server disk.
  await deleteUploadsByUrl([room.mediaUrl, room.subtitleUrl]);
}

/**
 * Returns active room from in-memory map for socket feature handlers.
 *
 * @param code Room code.
 * @returns ActiveRoom or undefined.
 */
export function getActiveRoom(code: string): ActiveRoom | undefined {
  return activeRooms.get(code.toUpperCase());
}
