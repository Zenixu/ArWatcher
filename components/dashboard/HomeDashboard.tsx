'use client';

import { BookOpen, Loader2, LogIn, LogOut, Settings, Users } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { SessionPayload } from '@/lib/auth/session';
import { uploadLocalFile } from '@/lib/media/upload-client';
import { CreateRoomForm } from './CreateRoomForm';
import { HistoryList, type HistoryFilter, type RoomHistoryItem } from './HistoryList';
import { PublicRoomGrid, type PublicRoomItem } from './PublicRoomGrid';
import { WelcomeCard } from './WelcomeCard';

export type { RoomHistoryItem } from './HistoryList';

type HomeDashboardProps = {
  user: SessionPayload | null;
  initialRooms: RoomHistoryItem[];
};

const monoStyle = {
  fontFamily: 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

const inputClass =
  'w-full min-h-11 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-void)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none';

const errorBannerClass =
  'rounded-lg border border-[var(--moment)]/40 bg-[var(--moment-soft)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)]';

/**
 * Signed-in lobby for creating rooms, joining by code, and reopening session notes.
 * Flat landing-v4 style: navy var(--bg-void), surfaces var(--bg-raised) / var(--bg-surface), hairline
 * borders var(--line-strong), red var(--moment) only for the primary action and delete.
 * No glass, no gradient, no amber.
 *
 * @param user Current session user, when authenticated.
 * @param initialRooms Room memberships loaded on the server.
 * @returns Rendered dashboard.
 */
export function HomeDashboard({ user, initialRooms }: HomeDashboardProps) {
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomHistoryItem[]>(initialRooms);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [deletedNotice, setDeletedNotice] = useState<string | null>(null);

  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [roomTitle, setRoomTitle] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [mediaUrl, setMediaUrl] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{ fileName: string; percent: number } | null>(
    null,
  );
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomItem[]>([]);
  const [publicLoading, setPublicLoading] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);
  const [joiningCode, setJoiningCode] = useState<string | null>(null);
  const [publicQuery, setPublicQuery] = useState('');
  const [historyQuery, setHistoryQuery] = useState('');

  const visibleRooms = useMemo(() => {
    const byStatus = filter === 'all' ? rooms : rooms.filter((room) => room.status === filter);
    const needle = historyQuery.trim().toLowerCase();
    if (!needle) return byStatus;
    return byStatus.filter(
      (room) =>
        room.code.toLowerCase().includes(needle) ||
        (room.title ?? '').toLowerCase().includes(needle) ||
        room.hostName.toLowerCase().includes(needle),
    );
  }, [filter, historyQuery, rooms]);
  const filteredPublicRooms = useMemo(() => {
    const needle = publicQuery.trim().toLowerCase();
    if (!needle) return publicRooms;
    return publicRooms.filter(
      (room) =>
        room.code.toLowerCase().includes(needle) ||
        (room.title ?? '').toLowerCase().includes(needle) ||
        room.hostName.toLowerCase().includes(needle),
    );
  }, [publicQuery, publicRooms]);
  const activeHostedRoom = rooms.find((room) => room.role === 'host' && room.status === 'active');

  // Public rooms are fetched on mount and again whenever the tab regains focus, so a room
  // created or closed elsewhere appears without a manual reload.
  useEffect(() => {
    let cancelled = false;
    async function loadPublicRooms() {
      try {
        const res = await fetch('/api/rooms/public', { cache: 'no-store' });
        const data = (await res.json().catch(() => null)) as
          | { rooms?: PublicRoomItem[]; error?: { message?: string } }
          | null;
        if (!res.ok) throw new Error(data?.error?.message || 'Gagal memuat room publik');
        if (!cancelled) setPublicRooms(data?.rooms ?? []);
      } catch (error) {
        if (!cancelled) setPublicError(error instanceof Error ? error.message : 'Gagal memuat room publik');
      } finally {
        if (!cancelled) setPublicLoading(false);
      }
    }
    function reloadWhenVisible() {
      if (document.visibilityState === 'visible') void loadPublicRooms();
    }
    void loadPublicRooms();
    window.addEventListener('focus', reloadWhenVisible);
    document.addEventListener('visibilitychange', reloadWhenVisible);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', reloadWhenVisible);
      document.removeEventListener('visibilitychange', reloadWhenVisible);
    };
  }, []);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  }

  /** Uploads a local film and fills the create-room form with its session-scoped URL. */
  async function handleUploadFile(file: File) {
    setUploadError(null);
    setCreateError(null);
    setUploadedName(null);
    setUploadProgress({ fileName: file.name, percent: 0 });

    try {
      const result = await uploadLocalFile(file, 'video', (percent) =>
        setUploadProgress({ fileName: file.name, percent }),
      );
      setMediaUrl(result.url);
      setUploadedName(file.name);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload gagal');
    } finally {
      setUploadProgress(null);
    }
  }

  async function handleCreateRoom(event: FormEvent) {
    event.preventDefault();
    if (uploadProgress) return;
    setCreateLoading(true);
    setCreateError(null);

    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: roomTitle.trim(), visibility, mediaUrl }),
      });
      const data = (await res.json().catch(() => null)) as
        | { code?: string; error?: { message?: string } }
        | null;

      if (!res.ok || !data?.code) {
        setCreateError(data?.error?.message || 'Gagal membuat room');
        return;
      }

      router.push(`/room/${data.code}`);
    } catch {
      setCreateError('Gagal terhubung ke server');
    } finally {
      setCreateLoading(false);
    }
  }

  /** Joins an open public room straight from the dashboard list. */
  async function handleJoinPublicRoom(code: string) {
    setJoiningCode(code);
    setPublicError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/join`, { method: 'POST' });
      const data = (await res.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;
      if (!res.ok) {
        setPublicError(data?.error?.message || 'Gagal bergabung ke room publik');
        return;
      }
      router.push(`/room/${code}`);
    } catch {
      setPublicError('Gagal terhubung ke server');
    } finally {
      setJoiningCode(null);
    }
  }

  async function handleJoinRoom(event: FormEvent) {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;

    // Guests sign in first; the room page adds them as a member on arrival.
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/room/${code}`)}`);
      return;
    }

    setJoinLoading(true);
    setJoinError(null);

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/join`, {
        method: 'POST',
      });
      const data = (await res.json().catch(() => null)) as
        | { role?: string; error?: { code?: string; message?: string } }
        | null;

      if (!res.ok) {
        if (data?.error?.code === 'ROOM_CLOSED') {
          router.push(`/room/${code}`);
          return;
        }
        setJoinError(data?.error?.message || 'Gagal bergabung ke room');
        return;
      }

      router.push(`/room/${code}`);
    } catch {
      setJoinError('Gagal terhubung ke server');
    } finally {
      setJoinLoading(false);
    }
  }

  /**
   * Removes a room from this user's history. Guest: only their own membership
   * is removed, the room stays for everyone else. Host: the whole room is
   * deleted, so the button asks for confirmation first.
   */
  async function handleDeleteRoom(room: RoomHistoryItem) {
    setDeletingCode(room.code);
    setHistoryError(null);
    setDeletedNotice(null);

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(room.code)}/membership`, {
        method: 'DELETE',
      });
      const data = (await res.json().catch(() => null)) as
        | { deleted?: string; error?: { message?: string } }
        | null;

      if (!res.ok) {
        setHistoryError(data?.error?.message || 'Gagal menghapus room');
        return;
      }

      setRooms((prev) => prev.filter((item) => item.code !== room.code));
      setDeletedNotice(
        room.role === 'host'
          ? `Room ${room.code} dihapus.`
          : `Room ${room.code} dihapus dari riwayat.`,
      );
    } catch {
      setHistoryError('Gagal terhubung ke server');
    } finally {
      setDeletingCode(null);
      setConfirmDeleteCode(null);
    }
  }

  return (
    <div
      className="min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)]"
      style={{ fontFamily: 'var(--font-jakarta), ui-sans-serif, system-ui, sans-serif' }}
    >
      <header className="sticky top-0 z-40 border-b border-[var(--line-strong)] bg-[var(--bg-void)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard" aria-label="ArWatcher" className="inline-flex">
            <Logo />
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--bg-raised)] text-xs font-bold"
              >
                {user.displayName.trim().charAt(0).toUpperCase() || '?'}
              </span>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-bold">{user.displayName}</p>
                <p className="text-xs text-[var(--text-muted)]">{user.email}</p>
              </div>
              <Link
                href="/panduan"
                aria-label="Panduan penggunaan"
                title="Panduan penggunaan"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] hover:border-[var(--line-strong)]"
              >
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                href="/settings"
                aria-label="Pengaturan akun"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] hover:border-[var(--line-strong)]"
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar"
                title="Keluar"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] hover:border-[var(--line-strong)]"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--moment)] px-4 text-sm font-bold whitespace-nowrap text-white hover:bg-[var(--moment-strong)]"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Masuk / Daftar
            </Link>
          )}
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 h-64 w-[42rem] -translate-x-1/2 rounded-full bg-[var(--moment-soft)] blur-3xl"
        />
        <section className="rise">
          <h1 className="max-w-3xl text-2xl font-extrabold tracking-tight sm:text-3xl">
            {user ? `Halo, ${user.displayName.split(' ')[0]}.` : 'Masuk untuk mulai nonton bareng.'}
          </h1>
          {user && (
            <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-[var(--text-secondary)]">
              {activeHostedRoom
                ? `Room ${activeHostedRoom.code} masih aktif. Tutup dulu sebelum membuat room baru.`
                : 'Kamu belum punya room. Buat room baru, atau gabung ke room publik di bawah.'}
            </p>
          )}
        </section>

        {user && <WelcomeCard userId={user.userId} displayName={user.displayName} />}

        <div
          className="rise grid items-stretch gap-4 lg:grid-cols-2"
          style={{ animationDelay: '60ms' }}
        >
          <CreateRoomForm
            user={user}
            activeHostedRoom={activeHostedRoom}
            createStep={createStep}
            setCreateStep={setCreateStep}
            roomTitle={roomTitle}
            setRoomTitle={setRoomTitle}
            visibility={visibility}
            setVisibility={setVisibility}
            mediaUrl={mediaUrl}
            setMediaUrl={setMediaUrl}
            createLoading={createLoading}
            createError={createError}
            uploadProgress={uploadProgress}
            uploadedName={uploadedName}
            setUploadedName={setUploadedName}
            uploadError={uploadError}
            setUploadError={setUploadError}
            handleCreateRoom={handleCreateRoom}
            handleUploadFile={handleUploadFile}
          />
          <section className="panel-card flex flex-col rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-[var(--sync)]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">Gabung room</h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Masukkan kode enam karakter dari host.</p>

            <form onSubmit={handleJoinRoom} className="mt-5 space-y-4">
              <div>
                <label htmlFor="joinCode" className="mb-1.5 block text-sm font-bold">
                  Kode Room (6 karakter)
                </label>
                <input
                  id="joinCode"
                  name="joinCode"
                  type="text"
                  required
                  maxLength={6}
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  placeholder="Contoh: DEMK42"
                  className={`${inputClass} tracking-widest uppercase`}
                  style={monoStyle}
                />
              </div>

              {joinError && (
                <div role="alert" className={errorBannerClass}>
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={joinLoading}
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--moment-strong)] disabled:opacity-50"
              >
                {joinLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Gabung ke Room
              </button>
            </form>
            <p className="mt-auto pt-5 text-[11px] text-[var(--text-muted)]">
              Belum punya kode?{' '}
              <a
                href="#room-publik"
                className="font-bold text-[var(--text-primary)] underline underline-offset-2"
              >
                Pilih room publik
              </a>{' '}
              di bawah.
            </p>
          </section>
        </div>

        {user && (
          <PublicRoomGrid
            user={user}
            filteredPublicRooms={filteredPublicRooms}
            publicQuery={publicQuery}
            setPublicQuery={setPublicQuery}
            publicError={publicError}
            publicLoading={publicLoading}
            joiningCode={joiningCode}
            handleJoinPublicRoom={handleJoinPublicRoom}
          />
        )}

        {user && (
          <HistoryList
            visibleRooms={visibleRooms}
            filter={filter}
            setFilter={setFilter}
            historyQuery={historyQuery}
            setHistoryQuery={setHistoryQuery}
            historyError={historyError}
            deletedNotice={deletedNotice}
            setDeletedNotice={setDeletedNotice}
            confirmDeleteCode={confirmDeleteCode}
            setConfirmDeleteCode={setConfirmDeleteCode}
            deletingCode={deletingCode}
            handleDeleteRoom={handleDeleteRoom}
          />
        )}
      </main>
    </div>
  );
}
