import { NextResponse } from 'next/server';
import { apiError } from '@/lib/shared/api-response';
import { prisma } from '@/lib/shared/db';
import { getSessionUser } from '@/lib/auth/session';

/**
 * Lists active public rooms other hosts opened, so anyone can join without a code.
 *
 * @returns 200 `{ rooms }` ordered newest first, or 401 when signed out.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }

  await prisma.room.updateMany({
    where: { status: 'active', visibility: 'public', expiresAt: { lt: new Date() } },
    data: { status: 'closed', isPlaying: false },
  });

  const rows = await prisma.room.findMany({
    where: {
      status: 'active',
      visibility: 'public',
      expiresAt: { gt: new Date() },
      hostId: { not: user.userId },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      code: true,
      title: true,
      mediaType: true,
      expiresAt: true,
      createdAt: true,
      host: { select: { displayName: true } },
      _count: { select: { members: true } },
    },
  });

  return NextResponse.json({
    rooms: rows.map((room) => ({
      code: room.code,
      title: room.title,
      mediaType: room.mediaType,
      hostName: room.host.displayName,
      memberCount: room._count.members,
      expiresAt: room.expiresAt.toISOString(),
      createdAt: room.createdAt.toISOString(),
    })),
  });
}
