'use client';

import {
  ArrowLeft,
  Download,
  Film,
  Globe,
  History,
  Loader2,
  LogIn,
  LogOut,
  PlusCircle,
  Search,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { SessionPayload } from '@/lib/session';
import { uploadLocalFile } from '@/lib/upload-client';

export type RoomHistoryItem = {
  code: string;
  title: string | null;
  visibility: 'private' | 'public';
  mediaType: 'youtube' | 'mp4' | 'hls';
  status: 'active' | 'closed';
  role: 'host' | 'guest';
  hostName: string;
  bookmarkCount: number;
  messageCount: number;
  memberCount: number;
  expiresAt: string;
  createdAt: string;
};

type PublicRoomItem = {
  code: string;
  title: string | null;
  mediaType: 'youtube' | 'mp4' | 'hls';
  hostName: string;
  memberCount: number;
  expiresAt: string;
  createdAt: string;
};

type HomeDashboardProps = {
  user: SessionPayload | null;
  initialRooms: RoomHistoryItem[];
};

type HistoryFilter = 'all' | 'active' | 'closed';

const HISTORY_PAGE_SIZE = 8;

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
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [deletedNotice, setDeletedNotice] = useState<string | null>(null);

  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [roomTitle, setRoomTitle] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [mediaUrl, setMediaUrl] = useState('');
  const [legalConfirmed, setLegalConfirmed] = useState(false);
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
  const shownRooms =
    showAllHistory || historyQuery.trim()
      ? visibleRooms
      : visibleRooms.slice(0, HISTORY_PAGE_SIZE);
  const activeHostedRoom = rooms.find((room) => room.role === 'host' && room.status === 'active');

  useEffect(() => {
    let cancelled = false;
    async function loadPublicRooms() {
      try {
        const res = await fetch('/api/rooms/public');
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
    void loadPublicRooms();
    return () => {
      cancelled = true;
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
        body: JSON.stringify({ title: roomTitle.trim(), visibility, mediaUrl, legalConfirmed }),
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

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
        <section>
          <h1 className="max-w-3xl text-2xl font-extrabold tracking-tight sm:text-3xl">
            {user ? 'Nonton bersama. Tetap sinkron.' : 'Masuk untuk mulai nonton bareng.'}
          </h1>
          <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-[var(--text-secondary)]">
            {user
              ? 'Momen penting tidak lewat. Buat room, bagikan kode, lalu mulai sesi belajar bersama.'
              : 'Room publik, kode undangan, dan riwayat sesi tersedia setelah kamu masuk. Cukup satu akun.'}
          </p>
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          {!user ? (
            <section className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <PlusCircle className="h-5 w-5 text-[var(--sync)]" aria-hidden="true" />
                <h2 className="text-lg font-extrabold">Buat room baru</h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Masuk dulu untuk membuat room, memilih video, dan membagikan kode enam karakter ke
                peserta.
              </p>
              <Link
                href="/login?next=/dashboard"
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Masuk untuk membuat room
              </Link>
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                Belum punya akun?{' '}
                <Link
                  href="/login?mode=register"
                  className="font-bold text-[var(--text-primary)] underline underline-offset-2"
                >
                  Daftar gratis
                </Link>
              </p>
            </section>
          ) : (
          <section className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <PlusCircle className="h-5 w-5 text-[var(--sync)]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">Buat room baru</h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {activeHostedRoom
                ? 'Satu akun hanya boleh punya satu room aktif.'
                : createStep === 1
                  ? 'Langkah 1 dari 2 · nama dan akses room'
                  : 'Langkah 2 dari 2 · sumber video'}
            </p>

            {activeHostedRoom ? (
              <div className="mt-5 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-void)] p-4">
                <p className="text-sm font-bold">Kamu masih punya room aktif</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  <span className="font-bold text-[var(--text-primary)]" style={monoStyle}>
                    {activeHostedRoom.code}
                  </span>{' '}
                  · {activeHostedRoom.title ?? 'Tanpa nama'}. Tutup sesi itu dulu sebelum membuat room
                  baru.
                </p>
                <Link
                  href={`/room/${activeHostedRoom.code}`}
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
                >
                  Buka room untuk menutup sesi
                </Link>
              </div>
            ) : createStep === 1 ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (roomTitle.trim().length < 2) return;
                  setCreateStep(2);
                }}
                className="mt-5 space-y-4"
              >
                <div>
                  <label htmlFor="roomTitle" className="mb-1.5 block text-sm font-bold">
                    Nama room
                  </label>
                  <input
                    id="roomTitle"
                    name="roomTitle"
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={roomTitle}
                    onChange={(event) => setRoomTitle(event.target.value)}
                    placeholder="Contoh: Belajar Fisika Bab 4"
                    className={inputClass}
                  />
                </div>

                <fieldset>
                  <legend className="mb-1.5 text-sm font-bold">Akses room</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        {
                          value: 'private',
                          label: 'Privat',
                          hint: 'Hanya yang punya kode 6 karakter.',
                        },
                        {
                          value: 'public',
                          label: 'Publik',
                          hint: 'Tampil di dashboard semua user.',
                        },
                      ] as const
                    ).map((option) => {
                      const selected = visibility === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setVisibility(option.value)}
                          className={`rounded-lg border px-3 py-3 text-left transition-colors ${
                            selected
                              ? 'border-[var(--moment)] bg-[var(--moment-soft)]'
                              : 'border-[var(--line-strong)] bg-[var(--bg-void)] hover:border-[var(--line-strong)]'
                          }`}
                        >
                          <span className="block text-sm font-bold">{option.label}</span>
                          <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">{option.hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <button
                  type="submit"
                  disabled={roomTitle.trim().length < 2}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)] disabled:opacity-50"
                >
                  Lanjut atur video
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreateRoom} className="mt-5 space-y-4">
                <div className="flex items-start justify-between gap-3 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-void)] px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{roomTitle.trim()}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {visibility === 'public' ? 'Publik' : 'Privat'} · bisa diubah sebelum dibuat
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCreateStep(1)}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[var(--sync)] hover:text-[var(--text-primary)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </button>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="mediaUrl" className="text-sm font-bold">
                      URL Video
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaUrl('/demo/sample.mp4');
                        setUploadedName(null);
                        setUploadError(null);
                      }}
                      className="text-xs font-semibold text-[var(--sync)] underline underline-offset-2 hover:text-[var(--text-primary)]"
                    >
                      Pakai video demo offline
                    </button>
                  </div>
                  <input
                    id="mediaUrl"
                    name="mediaUrl"
                    type="text"
                    required
                    value={mediaUrl}
                    onChange={(event) => {
                      setMediaUrl(event.target.value);
                      setUploadedName(null);
                    }}
                    placeholder="https://youtube.com/watch?v=... atau /demo/sample.mp4"
                    className={inputClass}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold hover:border-[var(--line-strong)]">
                    <Upload className="h-4 w-4 text-[var(--sync)]" aria-hidden="true" />
                    Upload film dari perangkat
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/x-matroska,.mp4,.m4v,.mov,.mkv,.webm"
                      disabled={uploadProgress !== null || createLoading}
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handleUploadFile(file);
                        event.target.value = '';
                      }}
                    />
                  </label>
                  {uploadedName && (
                    <span className="rounded-full border border-[var(--line-strong)] bg-[var(--bg-void)] px-2.5 py-1 text-xs font-semibold">
                      File siap: {uploadedName}
                    </span>
                  )}
                  <span className="text-[11px] text-[var(--text-muted)]">MP4/M4V/MOV/MKV/WebM · maks 3 GB</span>
                </div>

                {uploadProgress && (
                  <div role="status" aria-live="polite">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate text-[var(--text-secondary)]">{uploadProgress.fileName}</span>
                      <span className="shrink-0 font-bold">{uploadProgress.percent}%</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--bg-void)]">
                      <div
                        className="h-full rounded-full bg-[var(--moment)] transition-[width] duration-200"
                        style={{ width: `${uploadProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadError && (
                  <div role="alert" className={errorBannerClass}>
                    {uploadError}
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={legalConfirmed}
                    onChange={(event) => setLegalConfirmed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--line-strong)] bg-[var(--bg-void)] accent-[var(--moment)]"
                  />
                  <span>
                    Saya menyatakan sumber video ini legal, memiliki izin penayangan/edukasi, dan bukan
                    tautan bajakan.
                  </span>
                </label>

                {createError && (
                  <div role="alert" className={errorBannerClass}>
                    {createError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={createLoading || uploadProgress !== null || !mediaUrl.trim()}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)] disabled:opacity-50"
                >
                  {createLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Buat room &amp; jadi host
                </button>
              </form>
            )}
          </section>

          )}
          <section className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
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
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold hover:border-[var(--line-strong)] disabled:opacity-50"
              >
                {joinLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Gabung ke Room
              </button>
            </form>

            <p className="mt-5 border-t border-[var(--line-strong)] pt-4 text-xs text-[var(--text-secondary)]">
              Ingin langsung mencoba? Isi kode demo{' '}
              <button
                type="button"
                onClick={() => setJoinCode('DEMK42')}
                className="font-bold text-[var(--sync)] underline underline-offset-2 hover:text-[var(--text-primary)]"
                style={monoStyle}
              >
                DEMK42
              </button>{' '}
              yang sudah terisi contoh klip lokal dan penanda momen.
            </p>
          </section>
        </div>

        <section
          id="room-publik"
          className="panel-card scroll-mt-20 rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Globe className="h-5 w-5 text-[var(--sync)]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">Room publik</h2>
              {user && (
                <span className="text-xs text-[var(--text-muted)]">
                  {filteredPublicRooms.length} room
                </span>
              )}
            </div>
          </div>
          {!user ? (
            <div className="surface-inset mt-3 flex flex-col items-start gap-3 rounded-xl px-4 py-5">
              <p className="text-sm text-[var(--text-secondary)]">
                Masuk untuk melihat room publik yang sedang aktif.
              </p>
              <Link
                href="/login?next=/dashboard%23room-publik"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] px-4 text-sm font-bold hover:border-[var(--moment)]"
              >
                Masuk
              </Link>
            </div>
          ) : (
            <>
          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={publicQuery}
              onChange={(event) => setPublicQuery(event.target.value)}
              placeholder="Cari nama room, kode, atau host"
              aria-label="Cari room publik"
              className="field-base field-search"
            />
          </div>

          {publicError && (
            <div role="alert" className={`${errorBannerClass} mb-3`}>
              {publicError}
            </div>
          )}

          {publicLoading ? (
            <p className="border-y border-[var(--line-strong)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">
              Memuat room publik…
            </p>
          ) : filteredPublicRooms.length === 0 ? (
            <div className="surface-inset mt-3 flex flex-col items-center gap-2 rounded-xl px-4 py-8 text-center">
              <Globe className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
              <p className="text-sm text-[var(--text-secondary)]">
                {publicQuery.trim()
                  ? 'Tidak ada room publik yang cocok dengan pencarian.'
                  : 'Belum ada room publik. Buat room dengan akses publik agar muncul di sini.'}
              </p>
            </div>
          ) : (
            <ul className="mt-3 grid max-h-[22rem] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
              {filteredPublicRooms.map((room) => (
                <li
                  key={room.code}
                  className="flex flex-col gap-1.5 rounded-xl border border-[var(--line-strong)] bg-[var(--bg-surface)] p-3 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[var(--moment)]/60 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold tracking-wider" style={monoStyle}>
                      {room.code}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--sync)]" aria-hidden="true" />
                      Aktif
                    </span>
                  </div>
                  <p className="line-clamp-1 text-sm font-semibold">{room.title ?? 'Tanpa nama'}</p>
                  <p className="line-clamp-1 text-xs text-[var(--text-muted)]">
                    Host: {room.hostName} · {room.memberCount} peserta ·{' '}
                    {room.mediaType.toUpperCase()}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Berakhir{' '}
                    {new Date(room.expiresAt).toLocaleString('id-ID', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </p>
                  <button
                    type="button"
                    disabled={joiningCode !== null}
                    onClick={() => void handleJoinPublicRoom(room.code)}
                    className="mt-auto inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] px-3 text-sm font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--moment)] disabled:opacity-50"
                  >
                    {joiningCode === room.code && (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    Gabung
                  </button>
                </li>
              ))}
            </ul>
          )}
            </>
          )}
        </section>

        {user && (
        <section className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="h-5 w-5 text-[var(--sync)]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">Room terakhir</h2>
              <span className="text-xs text-[var(--text-muted)]">{visibleRooms.length} room</span>
            </div>
            <div
              className="flex gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] p-1"
              aria-label="Filter riwayat room"
            >
              {(
                [
                  ['all', 'Semua'],
                  ['active', 'Aktif'],
                  ['closed', 'Arsip'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setFilter(value);
                    setShowAllHistory(false);
                  }}
                  aria-pressed={filter === value}
                  className={`inline-flex min-h-9 items-center justify-center rounded-md px-3 text-xs font-bold ${
                    filter === value ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={historyQuery}
              onChange={(event) => {
                setHistoryQuery(event.target.value);
                setShowAllHistory(false);
              }}
              placeholder="Cari nama room, kode, atau host"
              aria-label="Cari riwayat room"
              className="field-base field-search"
            />
          </div>
          {historyError && (
            <div role="alert" className={`${errorBannerClass} mb-3`}>
              {historyError}
            </div>
          )}
          {deletedNotice && (
            <p role="status" className="mb-3 text-sm text-[var(--text-secondary)]">
              {deletedNotice}{' '}
              <button
                type="button"
                onClick={() => setDeletedNotice(null)}
                className="font-bold underline underline-offset-2"
              >
                Tutup
              </button>
            </p>
          )}

          {visibleRooms.length === 0 ? (
            <div className="surface-inset mt-3 flex flex-col items-center gap-2 rounded-xl px-4 py-8 text-center">
              <Film className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
              <p className="text-sm text-[var(--text-secondary)]">
                {historyQuery.trim()
                  ? 'Tidak ada room yang cocok dengan pencarian.'
                  : 'Belum ada sesi di filter ini. Buat room untuk mulai nonton bersama.'}
              </p>
            </div>
          ) : (
            <>
              <ul className="mt-3 grid max-h-[23rem] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
                {shownRooms.map((room) => {
                  const confirming = confirmDeleteCode === room.code;
                  const deleting = deletingCode === room.code;
                  return (
                    <li
                      key={room.code}
                      className="flex flex-col gap-1.5 rounded-xl border border-[var(--line-strong)] bg-[var(--bg-surface)] p-3 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[var(--moment)]/60 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold tracking-wider" style={monoStyle}>
                          {room.code}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              room.status === 'active' ? 'bg-[var(--sync)]' : 'bg-[var(--text-muted)]'
                            }`}
                            aria-hidden="true"
                          />
                          {room.status === 'active' ? 'Aktif' : 'Selesai'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <p className="line-clamp-1 flex-1 text-sm font-semibold">
                          {room.title ?? 'Tanpa nama'}
                        </p>
                        <span className="shrink-0 rounded-full border border-[var(--line-strong)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                          {room.visibility === 'public' ? 'Publik' : 'Privat'}
                        </span>
                      </div>
                      <p className="line-clamp-1 text-xs text-[var(--text-muted)]">
                        {room.role === 'host' ? 'Host' : 'Tamu'} · {room.mediaType.toUpperCase()} ·{' '}
                        {room.hostName} · {room.bookmarkCount} momen
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {room.status === 'active'
                          ? `Berakhir ${new Date(room.expiresAt).toLocaleString('id-ID', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}`
                          : new Date(room.createdAt).toLocaleDateString('id-ID')}
                      </p>
                      {confirming ? (
                        <div className="mt-auto flex flex-col gap-2 pt-1">
                          <span className="text-xs text-[var(--text-secondary)]">
                            {room.role === 'host'
                              ? 'Hapus room ini untuk semua peserta?'
                              : 'Hapus dari riwayat?'}
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDeleteRoom(room)}
                              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[var(--moment)] px-3 text-xs font-bold text-white hover:bg-[var(--moment-strong)] disabled:opacity-50"
                            >
                              {deleting && (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              )}
                              Hapus
                            </button>
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => setConfirmDeleteCode(null)}
                              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[var(--line-strong)] px-3 text-xs font-bold hover:border-[var(--line-strong)]"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-auto flex items-center gap-1 pt-1">
                          <Link
                            href={`/room/${room.code}`}
                            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] px-3 text-sm font-bold transition-colors hover:border-[var(--moment)]"
                          >
                            {room.status === 'active' ? 'Buka Room' : 'Lihat Catatan'}
                          </Link>
                          <a
                            href={`/api/rooms/${room.code}/export?format=md`}
                            aria-label={`Ekspor catatan ${room.code} sebagai Markdown`}
                            title="Ekspor catatan Markdown"
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                          >
                            <Download className="h-4 w-4" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCode(room.code)}
                            aria-label={
                              room.role === 'host'
                                ? `Hapus room ${room.code}`
                                : `Hapus ${room.code} dari riwayat`
                            }
                            title={room.role === 'host' ? 'Hapus room' : 'Hapus dari riwayat'}
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--moment)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {visibleRooms.length > HISTORY_PAGE_SIZE && (
                <button
                  type="button"
                  onClick={() => setShowAllHistory((v) => !v)}
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] px-4 text-sm font-bold hover:border-[var(--line-strong)]"
                >
                  {showAllHistory
                    ? 'Tampilkan lebih sedikit'
                    : `Tampilkan semua (${visibleRooms.length})`}
                </button>
              )}
            </>
          )}
        </section>
        )}
      </main>
    </div>
  );
}
