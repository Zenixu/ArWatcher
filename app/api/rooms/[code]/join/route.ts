import { NextResponse } from 'next/server';
import { apiError, getClientIp } from '@/lib/shared/api-response';
import { JOIN_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import { checkRateLimit } from '@/lib/room/rate-limit';
import { findRoomWithExpiryByCode, getRoomMembership } from '@/lib/room/room-service';
import { getSessionUser } from '@/lib/auth/session';
import { roomCodeSchema } from '@/lib/room/validation';

type RouteContext = {
  params: Promise<{ code: string }>;
};

/**
 * Idempotently joins an active room by code; preserves existing host/guest role when already a member.
 *
 * @param request Incoming HTTP POST request.
 * @param context Dynamic route params containing room code.
 * @returns 200 `{ role }` on success, or 401/403/404/409/429 JSON error.
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`join:${ip}`, JOIN_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return apiError(429, 'RATE_LIMITED', `Terlalu banyak percobaan join. Coba lagi dalam ${rate.retryAfterSec} detik.`);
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

  const existing = await getRoomMembership(room.id, user.userId);
  if (existing?.kickedAt) {
    return apiError(403, 'ROOM_KICKED', 'Anda telah dikeluarkan dari room ini');
  }

  if (room.status === 'closed') {
    return apiError(409, 'ROOM_CLOSED', 'Room sudah ditutup');
  }

  if (existing) {
    return NextResponse.json({ role: existing.role });
  }

  const created = await prisma.roomMember.create({
    data: {
      roomId: room.id,
      userId: user.userId,
      role: 'guest',
    },
    select: { role: true },
  });

  return NextResponse.json({ role: created.role });
}
