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

/**
 * Renders one room history row with a compact media placeholder and actions.
 *
 * @param room Room membership summary.
 * @returns Rendered history row.
 */
function RoomHistoryRow({ room }: { room: RoomHistoryItem }) {
  return (
    <li className="glass-panel flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl px-3 py-3">
      <div className="media-surface flex h-12 w-20 shrink-0 items-center justify-center rounded-lg">
        <Film className="h-4 w-4 text-muted" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="mono text-sm font-bold tracking-wider text-white">{room.code}</span>
          <span className={`chip ${room.status === 'active' ? 'chip-success' : ''}`}>
            <span
              className={`h-1.5 w-1.5 rounded-full ${room.status === 'active' ? 'bg-success' : 'bg-muted'}`}
              aria-hidden="true"
            />
            {room.status === 'active' ? 'Aktif' : 'Selesai'}
          </span>
        </div>
        <p className="mt-1 truncate text-xs text-muted">
          {room.role} · {room.mediaType.toUpperCase()} · Host: {room.hostName} · {room.bookmarkCount} momen ·{' '}
          {new Date(room.createdAt).toLocaleDateString('id-ID')}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Link
          href={`/room/${room.code}`}
          className="btn-base btn-secondary px-3"
        >
          {room.status === 'active' ? 'Buka Room' : 'Lihat Catatan'}
        </Link>
        <a
          href={`/api/rooms/${room.code}/export?format=md`}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-secondary transition hover:text-moment"
          title="Ekspor catatan Markdown"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          .md
        </a>
      </div>
    </li>
  );
}

/**
 * Signed-in lobby for creating rooms, joining by code, and reopening session notes.
 *
 * @param user Current session user, when authenticated.
 * @param initialRooms Room memberships loaded on the server.
 * @returns Rendered dashboard.
 */
export function HomeDashboard({ user, initialRooms }: HomeDashboardProps) {
  const router = useRouter();
  const [rooms] = useState<RoomHistoryItem[]>(initialRooms);
  const [filter, setFilter] = useState<HistoryFilter>('all');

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

  return (
    <div className="min-h-screen">
      <header className="glass-strong sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="flex items-baseline gap-2.5 text-white">
            <span className="mono text-sm font-bold text-moment">AW/</span>
            <span className="text-base font-bold tracking-tight">ArWatcher</span>
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line-glass)] bg-[var(--bg-raised)] text-xs font-semibold text-secondary"
              >
                {user.displayName.trim().charAt(0).toUpperCase() || '?'}
              </span>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-white">{user.displayName}</p>
                <p className="text-xs text-muted">{user.email}</p>
              </div>
              <Link
                href="/settings"
                aria-label="Pengaturan akun"
                className="btn-base btn-secondary h-11 w-11 px-0"
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar"
                className="btn-base btn-secondary h-11 w-11 px-0"
                title="Keluar"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-base btn-primary">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Masuk / Daftar
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        <section className="py-4 sm:py-8">
          <h1 className="max-w-3xl text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Nonton bersama. Tetap sinkron.
          </h1>
          <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-secondary">
            Momen penting tidak lewat. Buat room, bagikan kode, lalu mulai sesi belajar bersama.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="chip chip-sync">Host-only sync</span>
            <span className="chip chip-amber">Catatan ekspor</span>
            <span className="chip">Room privat</span>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="glass-panel rounded-[20px] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <PlusCircle className="h-5 w-5 text-moment" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-white">Buat room baru</h2>
            </div>
            <p className="mt-1 text-xs text-muted">Video, upload, atau demo lokal.</p>

            <form onSubmit={handleCreateRoom} className="mt-5 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="mediaUrl" className="text-sm font-medium text-white">
                    URL Video
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrl('/demo/sample.mp4');
                      setUploadedName(null);
                      setUploadError(null);
                    }}
                    className="text-xs font-medium text-moment hover:text-amber-300"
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
                  className="field-base"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-base btn-secondary cursor-pointer px-3">
                  <Upload className="h-4 w-4 text-moment" aria-hidden="true" />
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
                {uploadedName && <span className="chip chip-success">File siap: {uploadedName}</span>}
                <span className="text-[11px] text-muted">MP4/M4V/MOV/MKV/WebM · maks 8 GB</span>
              </div>

              {uploadProgress && (
                <div role="status" aria-live="polite">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-secondary">{uploadProgress.fileName}</span>
                    <span className="shrink-0 font-medium text-moment">{uploadProgress.percent}%</span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--bg-raised)]">
                    <div
                      className="h-full rounded-full bg-moment transition-[width] duration-200"
                      style={{ width: `${uploadProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div role="alert" className="status-banner status-banner-danger">
                  {uploadError}
                </div>
              )}

              <label className="flex items-start gap-2.5 text-xs leading-relaxed text-secondary">
                <input
                  type="checkbox"
                  checked={legalConfirmed}
                  onChange={(event) => setLegalConfirmed(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-[var(--bg-void)] accent-[var(--moment)]"
                />
                <span>
                  Saya menyatakan sumber video ini legal, memiliki izin penayangan/edukasi, dan bukan
                  tautan bajakan.
                </span>
              </label>

              {createError && (
                <div role="alert" className="status-banner status-banner-danger">
                  {createError}
                </div>
              )}

              <button
                type="submit"
                disabled={createLoading || uploadProgress !== null || !mediaUrl.trim()}
                className="btn-base btn-primary w-full"
              >
                {createLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Buat room &amp; jadi host
              </button>
            </form>
          </section>

          <section className="glass-panel rounded-[20px] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-sync" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-white">Gabung room</h2>
            </div>
            <p className="mt-1 text-xs text-muted">Masukkan kode enam karakter dari host.</p>

            <form onSubmit={handleJoinRoom} className="mt-5 space-y-4">
              <div>
                <label htmlFor="joinCode" className="mb-1.5 block text-sm font-medium text-white">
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
                  className="field-base mono text-base tracking-widest uppercase"
                />
              </div>

              {joinError && (
                <div role="alert" className="status-banner status-banner-danger">
                  {joinError}
                </div>
              )}

              <button type="submit" disabled={joinLoading} className="btn-base btn-sync w-full">
                {joinLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Gabung ke Room
              </button>
            </form>

            <div className="mt-5 border-t border-[var(--line-subtle)] pt-4 text-xs text-secondary">
              Ingin langsung mencoba? Isi kode demo{' '}
              <button
                type="button"
                onClick={() => setJoinCode('DEMK42')}
                className="mono font-semibold text-moment underline underline-offset-2 hover:text-amber-300"
              >
                DEMK42
              </button>{' '}
              yang sudah terisi contoh klip lokal dan penanda momen.
            </div>
          </section>
        </div>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <History className="h-5 w-5 text-success" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-white">Room terakhir</h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1" aria-label="Filter riwayat room">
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
                    onClick={() => setFilter(value)}
                    aria-pressed={filter === value}
                    className={`btn-base min-h-9 px-3 text-xs ${
                      filter === value ? 'bg-[var(--bg-raised)] text-white' : 'text-muted hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-muted">{visibleRooms.length} room</span>
            </div>
          </div>

          {visibleRooms.length === 0 ? (
            <div className="glass-panel flex flex-col items-center gap-2 rounded-2xl px-4 py-10 text-center">
              <Film className="h-8 w-8 text-muted" aria-hidden="true" />
              <p className="text-sm text-secondary">
                Belum ada sesi di filter ini. Buat room untuk mulai nonton bersama.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {visibleRooms.map((room) => (
                <RoomHistoryRow key={room.code} room={room} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
