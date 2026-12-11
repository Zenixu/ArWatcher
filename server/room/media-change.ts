import type { Server, Socket } from 'socket.io';
import { prisma } from '../../lib/shared/db';
import { deleteUploadsByUrl } from '../../lib/media/local-media';
import type { SessionPayload } from '../../lib/auth/session';
import { validateAndClassifyMediaUrl } from '../../lib/room/validation';
import type { ActiveRoom } from './manager';
/**
 * Switches a room to host-approved media and broadcasts the change to everyone.
 *
 * @param io Socket.io server instance.
 * @param socket Host socket used for validation errors.
 * @param room Active room to update.
 * @param rawUrl Candidate media URL from a request, upload, or queued item.
 * @param options.autoPlay Start the new media right away (host-approved queue item).
 * @returns True when the media switch succeeded.
 */
export async function changeRoomMedia(
  io: Server,
  socket: Socket,
  room: ActiveRoom,
  rawUrl: string,
  options: { autoPlay?: boolean } = {},
): Promise<boolean> {
  const classified = validateAndClassifyMediaUrl(rawUrl);
  if (!classified.ok) {
    socket.emit('room:error', { code: 'INVALID_MEDIA_URL', message: classified.message });
    return false;
  }

  const user = socket.data.user as SessionPayload;
  const autoPlay = options.autoPlay ?? false;
  const nowMs = Date.now();
  const previousMediaUrl = room.mediaUrl;
  room.mediaUrl = classified.data.mediaUrl;
  room.mediaType = classified.data.mediaType;
  room.isPlaying = autoPlay;
  room.positionSec = 0;
  room.positionUpdatedAtMs = nowMs;

  await prisma.room.update({
    where: { id: room.roomId },
    data: {
      mediaUrl: room.mediaUrl,
      mediaType: room.mediaType,
      isPlaying: autoPlay,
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
    autoPlay,
  });
  if (removedUploadUrl) {
    io.to(room.code).emit('queue:update', { queue: room.queue });
  }
  return true;
}
