import { HomeDashboard, type RoomHistoryItem } from '@/components/dashboard/HomeDashboard';
import { prisma } from '@/lib/shared/db';
import { getSessionUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/**
 * Signed-in dashboard: room creation, join form, and personal room history.
 *
 * @returns Rendered dashboard for the current session.
 */
export default async function DashboardPage() {
  const user = await getSessionUser();
  let initialRooms: RoomHistoryItem[] = [];

  if (user) {
    await prisma.room.updateMany({
      where: {
        status: 'active',
        expiresAt: { lt: new Date() },
        members: { some: { userId: user.userId } },
      },
      data: { status: 'closed', isPlaying: false },
    });

    const memberships = await prisma.roomMember.findMany({
      where: { userId: user.userId, kickedAt: null },
      orderBy: { joinedAt: 'desc' },
      take: 30,
      include: {
        room: {
          include: {
            host: { select: { displayName: true } },
            _count: { select: { bookmarks: true, messages: true, members: true } },
          },
        },
      },
    });

    initialRooms = memberships.map((m) => ({
      code: m.room.code,
      title: m.room.title,
      visibility: m.room.visibility,
      mediaType: m.room.mediaType,
      status: m.room.status,
      role: m.role,
      hostName: m.room.host.displayName,
      bookmarkCount: m.room._count.bookmarks,
      messageCount: m.room._count.messages,
      memberCount: m.room._count.members,
      expiresAt: m.room.expiresAt.toISOString(),
      createdAt: m.room.createdAt.toISOString(),
    }));
  }

  return <HomeDashboard user={user} initialRooms={initialRooms} />;
}
