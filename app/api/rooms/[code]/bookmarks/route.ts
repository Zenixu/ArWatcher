import { NextResponse } from 'next/server';
import { prisma } from '@/lib/shared/db';
import { authorizeRoomMemberRequest } from '@/lib/room/room-service';

type RouteContext = {
  params: Promise<{ code: string }>;
};

/**
 * Returns room bookmarks for authorized members (used in read-only closed room views).
 *
 * @param _request Incoming HTTP GET request.
 * @param context Dynamic route params containing room code.
 * @returns 200 `{ bookmarks }` ordered by playback timestamp.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { code } = await context.params;
  const auth = await authorizeRoomMemberRequest(code);
  if (!auth.ok) return auth.response;

  const rows = await prisma.bookmark.findMany({
    where: { roomId: auth.room.id },
    orderBy: [{ positionSec: 'asc' }, { createdAt: 'asc' }],
    include: {
      user: { select: { id: true, displayName: true } },
    },
  });

  const bookmarks = rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    displayName: row.user.displayName,
    positionSec: row.positionSec,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  return NextResponse.json({ bookmarks });
}
