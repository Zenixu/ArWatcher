import Link from 'next/link';
import { redirect } from 'next/navigation';
import { RoomClient } from '@/components/RoomClient';
import { MESSAGES_PAGE_SIZE } from '@/lib/constants';
import { prisma } from '@/lib/db';
import { findRoomWithExpiryByCode, getRoomMembership } from '@/lib/room-service';
import { getSessionUser } from '@/lib/session';
import { roomCodeSchema } from '@/lib/validation';
import type { BookmarkItem, ChatMessageItem } from '@/server/types';

export const dynamic = 'force-dynamic';

type RoomPageProps = {
  params: Promise<{ code: string }>;
};

export default async function RoomPage({ params }: RoomPageProps) {
  const { code: rawCode } = await params;
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/room/${rawCode.toUpperCase()}`)}`);
  }

  const parsedCode = roomCodeSchema.safeParse(rawCode);
  if (!parsedCode.success) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center p-6 text-center">
        <h1 className="text-xl font-bold text-white">Kode Room Tidak Valid</h1>
        <p className="mt-2 text-sm text-slate-400">Kode room harus 6 karakter valid.</p>
        <Link href="/dashboard" className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950">
          Kembali ke Beranda
        </Link>
      </main>
    );
  }

  const room = await findRoomWithExpiryByCode(parsedCode.data);
  if (!room) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center p-6 text-center">
        <h1 className="text-xl font-bold text-white">Room Tidak Ditemukan</h1>
        <p className="mt-2 text-sm text-slate-400">Periksa kembali kode 6 karakter dari host.</p>
        <Link href="/dashboard" className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950">
          Kembali ke Beranda
        </Link>
      </main>
    );
  }

  let membership = await getRoomMembership(room.id, user.userId);
  if (membership?.kickedAt) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center p-6 text-center">
        <h1 className="text-xl font-bold text-white">Akses Ditolak</h1>
        <p className="mt-2 text-sm text-rose-300">Anda telah dikeluarkan oleh host dari room ini.</p>
        <Link href="/dashboard" className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950">
          Kembali ke Beranda
        </Link>
      </main>
    );
  }

  if (!membership) {
    if (room.status === 'closed') {
      return (
        <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center p-6 text-center">
          <h1 className="text-xl font-bold text-white">Room Sudah Ditutup</h1>
          <p className="mt-2 text-sm text-slate-400">
            Room privat ini sudah selesai dan Anda belum bergabung sebelumnya.
          </p>
          <Link href="/dashboard" className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950">
            Kembali ke Beranda
          </Link>
        </main>
      );
    }

    membership = await prisma.roomMember.create({
      data: { roomId: room.id, userId: user.userId, role: 'guest' },
    });
  }

  let closedMessages: ChatMessageItem[] = [];
  let closedNextCursor: string | null = null;
  let closedBookmarks: BookmarkItem[] = [];

  if (room.status === 'closed') {
    const [msgRows, bookmarkRows] = await Promise.all([
      prisma.message.findMany({
        where: { roomId: room.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: MESSAGES_PAGE_SIZE + 1,
        include: { user: { select: { displayName: true } } },
      }),
      prisma.bookmark.findMany({
        where: { roomId: room.id },
        orderBy: [{ positionSec: 'asc' }, { createdAt: 'asc' }],
        include: { user: { select: { displayName: true } } },
      }),
    ]);

    const hasMore = msgRows.length > MESSAGES_PAGE_SIZE;
    const sliced = hasMore ? msgRows.slice(0, MESSAGES_PAGE_SIZE) : msgRows;
    closedNextCursor = hasMore ? sliced[sliced.length - 1]?.id ?? null : null;
    closedMessages = sliced.reverse().map((m) => ({
      id: m.id,
      userId: m.userId,
      displayName: m.user.displayName,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
    }));
    closedBookmarks = bookmarkRows.map((b) => ({
      id: b.id,
      userId: b.userId,
      displayName: b.user.displayName,
      positionSec: b.positionSec,
      note: b.note,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    }));
  }

  return (
    <RoomClient
      initialRoom={{
        code: room.code,
        title: room.title,
        allowRequests: room.allowRequests,
        mediaUrl: room.mediaUrl,
        mediaType: room.mediaType,
        status: room.status,
        hostId: room.hostId,
        role: membership.role,
        isMuted: membership.isMuted,
        expiresAt: room.expiresAt.toISOString(),
      }}
      currentUser={{ userId: user.userId, displayName: user.displayName }}
      initialClosedMessages={closedMessages}
      initialClosedNextCursor={closedNextCursor}
      initialClosedBookmarks={closedBookmarks}
    />
  );
}
