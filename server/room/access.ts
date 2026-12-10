import type { Socket } from 'socket.io';
import { prisma } from '../../lib/shared/db';
import type { SessionPayload } from '../../lib/auth/session';
import { getActiveRoom } from './manager';
/**
 * Sends the host the members currently blocked from the room so a mistaken
 * kick can be undone without closing the room.
 *
 * @param socket Host socket that receives the list.
 * @param roomId Database id of the active room.
 */
export async function sendKickedMembers(socket: Socket, roomId: string) {
  const rows = await prisma.roomMember.findMany({
    where: { roomId, kickedAt: { not: null } },
    select: { userId: true, user: { select: { displayName: true } } },
  });
  const members = rows
    .map((row) => ({ userId: row.userId, displayName: row.user.displayName }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  socket.emit('member:kicked:list', { members });
}

/**
 * Validates that the emitting socket belongs to an active, non-muted member inside its joined room.
 *
 * @param socket Emitting Socket.io socket.
 * @returns Room context or null after emitting room:error.
 */
export function requireUnmutedRoomMember(socket: Socket) {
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
