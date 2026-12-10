import Link from 'next/link';
import { redirect } from 'next/navigation';
import { RoomClient } from '@/components/room/RoomClient';
import { MESSAGES_PAGE_SIZE } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import { findRoomWithExpiryByCode, getRoomMembership } from '@/lib/room/room-service';
import { getSessionUser } from '@/lib/auth/session';
import { roomCodeSchema } from '@/lib/room/validation';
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
      <RoomFallback
        title="Kode Room Tidak Valid"
        description="Kode room harus 6 karakter dan tidak memakai 0, O, 1, atau I."
      />
    );
  }

  const room = await findRoomWithExpiryByCode(parsedCode.data);
  if (!room) {
    return (
      <RoomFallback
        title="Room Tidak Ditemukan"
        description="Room mungkin sudah dihapus atau kodenya salah. Cek lagi kode 6 karakter dari host, atau cari room publik di dashboard."
      />
    );
  }

  let membership = await getRoomMembership(room.id, user.userId);
  if (membership?.kickedAt) {
    return (
      <RoomFallback
        title="Akses Ditolak"
        description="Anda telah dikeluarkan oleh host dari room ini."
        tone="danger"
      />
    );
  }

  if (!membership) {
    if (room.status === 'closed') {
      return (
        <RoomFallback
          title="Room Sudah Ditutup"
          description="Room ini sudah selesai dan Anda belum bergabung sebelumnya."
        />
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
        visibility: room.visibility,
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

type RoomFallbackProps = {
  title: string;
  description: string;
  tone?: 'default' | 'danger';
};

/**
 * Branded in-room notice for invalid codes, missing rooms, kicks, and closed rooms.
 * Keeps the user inside the app with a clear way back instead of a raw 404.
 *
 * @param title Short heading describing the state.
 * @param description Actionable explanation.
 * @param tone Colors the heading red for access errors.
 * @returns Full-screen notice with dashboard and public-room links.
 */
function RoomFallback({ title, description, tone = 'default' }: RoomFallbackProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-void)] px-4 py-10 text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-6 text-center">
        <p className="text-xs font-extrabold tracking-[0.18em] text-[var(--moment)] uppercase">ArWatcher</p>
        <h1
          className={`mt-3 text-xl font-extrabold tracking-tight ${
            tone === 'danger' ? 'text-[var(--moment)]' : ''
          }`}
        >
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{description}</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
          >
            Kembali ke Dashboard
          </Link>
          <Link
            href="/dashboard#room-publik"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold hover:border-[var(--line-strong)]"
          >
            Cari Room Publik
          </Link>
        </div>
      </div>
    </main>
  );
}
