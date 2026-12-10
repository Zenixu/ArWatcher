import type { Room, RoomMember } from '../../generated/prisma/client';
import { apiError } from '../shared/api-response';
import { prisma } from '../shared/db';
import { getSessionUser, type SessionPayload } from '../auth/session';
import { roomCodeSchema } from './validation';

/**
 * Checks whether an active room has passed its expiration time and closes it lazily in DB.
 *
 * @param room Room record loaded from PostgreSQL.
 * @returns Updated Room record if expired, or original Room record.
 */
export async function syncRoomExpiry(room: Room): Promise<Room> {
  if (room.status === 'active' && Date.now() > room.expiresAt.getTime()) {
    return prisma.room.update({
      where: { id: room.id },
      data: { status: 'closed', isPlaying: false },
    });
  }
  return room;
}

/**
 * Looks up a room by its normalized 6-character code and applies lazy expiration.
 *
 * @param code Room code (case-insensitive, normalized uppercase).
 * @returns Room record or null if not found.
 */
export async function findRoomWithExpiryByCode(code: string): Promise<Room | null> {
  const room = await prisma.room.findUnique({
    where: { code: code.toUpperCase() },
  });
  if (!room) return null;
  return syncRoomExpiry(room);
}

/**
 * Retrieves a user's membership record for a given room.
 *
 * @param roomId Room ID.
 * @param userId User ID.
 * @returns RoomMember record or null.
 */
export async function getRoomMembership(roomId: string, userId: string): Promise<RoomMember | null> {
  return prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId } },
  });
}

/**
 * Authenticates the caller, validates the room code, checks room existence, and verifies non-kicked membership.
 *
 * @param rawCode Dynamic route parameter `[code]`.
 * @returns Authorized context `{ user, room, membership }` or a ready NextResponse error.
 */
export async function authorizeRoomMemberRequest(rawCode: string): Promise<
  | { ok: true; user: SessionPayload; room: Room; membership: RoomMember }
  | { ok: false; response: ReturnType<typeof apiError> }
> {
  const user = await getSessionUser();
  if (!user) {
    return { ok: false, response: apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu') };
  }

  const parsedCode = roomCodeSchema.safeParse(rawCode);
  if (!parsedCode.success) {
    return { ok: false, response: apiError(404, 'ROOM_NOT_FOUND', 'Room tidak ditemukan') };
  }

  const room = await findRoomWithExpiryByCode(parsedCode.data);
  if (!room) {
    return { ok: false, response: apiError(404, 'ROOM_NOT_FOUND', 'Room tidak ditemukan') };
  }

  const membership = await getRoomMembership(room.id, user.userId);
  if (!membership) {
    return { ok: false, response: apiError(403, 'FORBIDDEN', 'Anda bukan anggota room ini') };
  }

  if (membership.kickedAt) {
    return { ok: false, response: apiError(403, 'ROOM_KICKED', 'Anda telah dikeluarkan dari room ini') };
  }

  return { ok: true, user, room, membership };
}
