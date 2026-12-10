import { NextResponse } from 'next/server';
import { MESSAGES_PAGE_SIZE } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import { authorizeRoomMemberRequest } from '@/lib/room/room-service';

type RouteContext = {
  params: Promise<{ code: string }>;
};

/**
 * Returns paginated chat messages for an authorized room member (ordered chronologically).
 *
 * @param request Incoming HTTP GET request with optional `cursor` message ID.
 * @param context Dynamic route params containing room code.
 * @returns 200 `{ messages, nextCursor }` or 401/403/404 JSON error.
 */
export async function GET(request: Request, context: RouteContext) {
  const { code } = await context.params;
  const auth = await authorizeRoomMemberRequest(code);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const cursor = searchParams.get('cursor')?.trim() || undefined;

  const rows = await prisma.message.findMany({
    where: { roomId: auth.room.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MESSAGES_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      user: { select: { id: true, displayName: true } },
    },
  });

  const hasMore = rows.length > MESSAGES_PAGE_SIZE;
  const sliced = hasMore ? rows.slice(0, MESSAGES_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? sliced[sliced.length - 1]?.id ?? null : null;

  const messages = sliced.reverse().map((row) => ({
    id: row.id,
    userId: row.userId,
    displayName: row.user.displayName,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  }));

  return NextResponse.json({ messages, nextCursor });
}
