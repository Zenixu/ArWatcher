import { NextResponse } from 'next/server';
import { apiError } from '@/lib/shared/api-response';
import { findRoomWithExpiryByCode, getRoomMembership } from '@/lib/room/room-service';
import { getSessionUser } from '@/lib/auth/session';
import { roomCodeSchema } from '@/lib/room/validation';

type RouteContext = {
  params: Promise<{ code: string }>;
};

/**
 * Returns minimal room metadata without leaking messages, bookmarks, or private URLs to non-members.
 *
 * @param _request Incoming HTTP GET request.
 * @param context Dynamic route params containing room code.
 * @returns 200 room metadata scoped by membership, or 401/403/404 error.
 */
export async function GET(_request: Request, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }

  const { code: rawCode } = await context.params;
  const parsedCode = roomCodeSchema.safeParse(rawCode);
  if (!parsedCode.success) {
    return apiError(404, 'ROOM_NOT_FOUND', 'Room tidak ditemukan');
  }

  const room = await findRoomWithExpiryByCode(parsedCode.data);
  if (!room) {
    return apiError(404, 'ROOM_NOT_FOUND', 'Room tidak ditemukan');
  }

  const membership = await getRoomMembership(room.id, user.userId);
  if (membership?.kickedAt) {
    return apiError(403, 'ROOM_KICKED', 'Anda telah dikeluarkan dari room ini');
  }

  if (!membership) {
    return NextResponse.json({
      code: room.code,
      status: room.status,
      mediaType: room.mediaType,
      isMember: false,
    });
  }

  return NextResponse.json({
    code: room.code,
    status: room.status,
    mediaType: room.mediaType,
    mediaUrl: room.mediaUrl,
    hostId: room.hostId,
    role: membership.role,
    isMuted: membership.isMuted,
    expiresAt: room.expiresAt.toISOString(),
    isMember: true,
  });
}
