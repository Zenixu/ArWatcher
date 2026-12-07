'use client';

import {
  Download,
  Film,
  History,
  Loader2,
  LogIn,
  LogOut,
  PlusCircle,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import type { SessionPayload } from '@/lib/session';
import { uploadLocalFile } from '@/lib/upload-client';

export type RoomHistoryItem = {
  code: string;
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
  'w-full min-h-11 rounded-lg border border-[#26344D] bg-[#0D1526] px-3.5 py-2.5 text-sm text-[#F4F6F8] placeholder:text-[#94A3B8] focus:border-[#F4F6F8] focus:outline-none';

const errorBannerClass =
  'rounded-lg border border-[#E5322D]/40 bg-[#E5322D]/15 px-3 py-2 text-sm font-semibold text-[#F4F6F8]';

/**
 * Signed-in lobby for creating rooms, joining by code, and reopening session notes.
 * Flat landing-v4 style: navy #0D1526, surfaces #16233A / #1E2E4A, hairline
 * borders #26344D, red #E5322D only for the primary action and delete.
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

  const visibleRooms = useMemo(
    () => (filter === 'all' ? rooms : rooms.filter((room) => room.status === filter)),
    [filter, rooms],
  );
  const shownRooms = showAllHistory ? visibleRooms : visibleRooms.slice(0, HISTORY_PAGE_SIZE);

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
        body: JSON.stringify({ mediaUrl, legalConfirmed }),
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
      className="min-h-screen bg-[#0D1526] text-[#F4F6F8]"
      style={{ fontFamily: 'var(--font-jakarta), ui-sans-serif, system-ui, sans-serif' }}
    >
      <header className="sticky top-0 z-40 border-b border-[#26344D] bg-[#0D1526]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="flex items-baseline gap-2">
            <span className="text-sm font-extrabold text-[#E5322D]">AW/</span>
            <span className="text-base font-extrabold tracking-tight">ArWatcher</span>
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#26344D] bg-[#16233A] text-xs font-bold"
              >
                {user.displayName.trim().charAt(0).toUpperCase() || '?'}
              </span>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-bold">{user.displayName}</p>
                <p className="text-xs text-[#94A3B8]">{user.email}</p>
              </div>
              <Link
                href="/settings"
                aria-label="Pengaturan akun"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#26344D] bg-[#16233A] hover:border-[#F4F6F8]/40"
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar"
                title="Keluar"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#26344D] bg-[#16233A] hover:border-[#F4F6F8]/40"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#E5322D] px-4 text-sm font-bold text-white hover:bg-[#C92A26]"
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
            Nonton bersama. Tetap sinkron.
          </h1>
          <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-[#F4F6F8]/80">
            Momen penting tidak lewat. Buat room, bagikan kode, lalu mulai sesi belajar bersama.
          </p>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-[#26344D] bg-[#16233A] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <PlusCircle className="h-5 w-5 text-[#BFD9E8]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">Buat room baru</h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">Video, upload, atau demo lokal.</p>

            <form onSubmit={handleCreateRoom} className="mt-5 space-y-4">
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
                    className="text-xs font-semibold text-[#BFD9E8] underline underline-offset-2 hover:text-[#F4F6F8]"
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
                <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#26344D] bg-[#1E2E4A] px-3 text-sm font-bold hover:border-[#F4F6F8]/40">
                  <Upload className="h-4 w-4 text-[#BFD9E8]" aria-hidden="true" />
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
                  <span className="rounded-full border border-[#26344D] bg-[#0D1526] px-2.5 py-1 text-xs font-semibold">
                    File siap: {uploadedName}
                  </span>
                )}
                <span className="text-[11px] text-[#94A3B8]">MP4/M4V/MOV/MKV/WebM · maks 8 GB</span>
              </div>

              {uploadProgress && (
                <div role="status" aria-live="polite">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-[#F4F6F8]/80">{uploadProgress.fileName}</span>
                    <span className="shrink-0 font-bold">{uploadProgress.percent}%</span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#0D1526]">
                    <div
                      className="h-full rounded-full bg-[#E5322D] transition-[width] duration-200"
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

              <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#F4F6F8]/80">
                <input
                  type="checkbox"
                  checked={legalConfirmed}
                  onChange={(event) => setLegalConfirmed(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#26344D] bg-[#0D1526] accent-[#E5322D]"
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
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#E5322D] px-4 text-sm font-bold text-white hover:bg-[#C92A26] disabled:opacity-50"
              >
                {createLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Buat room &amp; jadi host
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#26344D] bg-[#16233A] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-[#BFD9E8]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">Gabung room</h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">Masukkan kode enam karakter dari host.</p>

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
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#26344D] bg-[#1E2E4A] px-4 text-sm font-bold hover:border-[#F4F6F8]/40 disabled:opacity-50"
              >
                {joinLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Gabung ke Room
              </button>
            </form>

            <p className="mt-5 border-t border-[#26344D] pt-4 text-xs text-[#F4F6F8]/80">
              Ingin langsung mencoba? Isi kode demo{' '}
              <button
                type="button"
                onClick={() => setJoinCode('DEMK42')}
                className="font-bold text-[#BFD9E8] underline underline-offset-2 hover:text-[#F4F6F8]"
                style={monoStyle}
              >
                DEMK42
              </button>{' '}
              yang sudah terisi contoh klip lokal dan penanda momen.
            </p>
          </section>
        </div>

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="h-5 w-5 text-[#BFD9E8]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">Room terakhir</h2>
              <span className="text-xs text-[#94A3B8]">{visibleRooms.length} room</span>
            </div>
            <div
              className="flex gap-1 rounded-lg border border-[#26344D] bg-[#16233A] p-1"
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
                    filter === value ? 'bg-[#1E2E4A] text-[#F4F6F8]' : 'text-[#94A3B8] hover:text-[#F4F6F8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {historyError && (
            <div role="alert" className={`${errorBannerClass} mb-3`}>
              {historyError}
            </div>
          )}
          {deletedNotice && (
            <p role="status" className="mb-3 text-sm text-[#F4F6F8]/80">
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
            <div className="flex flex-col items-center gap-2 border-y border-[#26344D] px-4 py-10 text-center">
              <Film className="h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
              <p className="text-sm text-[#F4F6F8]/80">
                Belum ada sesi di filter ini. Buat room untuk mulai nonton bersama.
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[#26344D] border-y border-[#26344D]">
                {shownRooms.map((room) => {
                  const confirming = confirmDeleteCode === room.code;
                  const deleting = deletingCode === room.code;
                  return (
                    <li key={room.code} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold tracking-wider" style={monoStyle}>
                            {room.code}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                room.status === 'active' ? 'bg-[#BFD9E8]' : 'bg-[#94A3B8]'
                              }`}
                              aria-hidden="true"
                            />
                            {room.status === 'active' ? 'Aktif' : 'Selesai'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                          {room.role === 'host' ? 'Host' : 'Tamu'} · {room.mediaType.toUpperCase()} ·
                          Host: {room.hostName} · {room.bookmarkCount} momen ·{' '}
                          {new Date(room.createdAt).toLocaleDateString('id-ID')}
                        </p>
                      </div>

                      {confirming ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-[#F4F6F8]/80">
                            {room.role === 'host'
                              ? 'Hapus room ini untuk semua peserta?'
                              : 'Hapus dari riwayat?'}
                          </span>
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => void handleDeleteRoom(room)}
                            className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#E5322D] px-3 text-xs font-bold text-white hover:bg-[#C92A26] disabled:opacity-50"
                          >
                            {deleting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                            Hapus
                          </button>
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => setConfirmDeleteCode(null)}
                            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#26344D] px-3 text-xs font-bold hover:border-[#F4F6F8]/40"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex shrink-0 items-center gap-1">
                          <Link
                            href={`/room/${room.code}`}
                            className="inline-flex min-h-9 items-center justify-center rounded-lg px-3 text-sm font-bold hover:bg-[#16233A]"
                          >
                            {room.status === 'active' ? 'Buka Room' : 'Lihat Catatan'}
                          </Link>
                          <a
                            href={`/api/rooms/${room.code}/export?format=md`}
                            aria-label={`Ekspor catatan ${room.code} sebagai Markdown`}
                            title="Ekspor catatan Markdown"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#16233A] hover:text-[#F4F6F8]"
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
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#16233A] hover:text-[#E5322D]"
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
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg border border-[#26344D] px-4 text-sm font-bold hover:border-[#F4F6F8]/40"
                >
                  {showAllHistory
                    ? 'Tampilkan lebih sedikit'
                    : `Tampilkan semua (${visibleRooms.length})`}
                </button>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
