import { NextResponse } from 'next/server';
import { prisma } from '@/lib/shared/db';
import { authorizeRoomMemberRequest } from '@/lib/room/room-service';

type RouteContext = {
  params: Promise<{ code: string }>;
};

/**
 * Removes a room from the caller's history.
 *
 * Guest: deletes only the caller's own membership, so the room stays for
 * everyone else and the caller can rejoin later with the code. Using a hard
 * delete (not `kickedAt`) matters here: the join route rejects kicked
 * members with 403, so a soft leave would permanently lock the caller out.
 *
 * Host: deletes the whole room (members, messages, and bookmarks cascade),
 * because a host without a membership would leave the room ownerless.
 *
 * @param _request Incoming HTTP DELETE request.
 * @param context Dynamic route params containing room code.
 * @returns 200 `{ deleted: 'room' | 'membership' }`, or 401/403/404 JSON error.
 */
export async function DELETE(_request: Request, context: RouteContext) {
  const { code: rawCode } = await context.params;
  const auth = await authorizeRoomMemberRequest(rawCode);
  if (!auth.ok) {
    return auth.response;
  }

  const { room, membership } = auth;

  if (membership.role === 'host') {
    await prisma.room.delete({ where: { id: room.id } });
    return NextResponse.json({ deleted: 'room' });
  }

  await prisma.roomMember.delete({
    where: { roomId_userId: { roomId: room.id, userId: membership.userId } },
  });
  return NextResponse.json({ deleted: 'membership' });
}
