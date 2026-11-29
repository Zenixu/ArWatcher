'use client';

import {
  Bookmark,
  Clock,
  Download,
  Film,
  History,
  Loader2,
  LogIn,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { SessionPayload } from '@/lib/session';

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

export function HomeDashboard({ user, initialRooms }: HomeDashboardProps) {
  const router = useRouter();
  const [rooms] = useState<RoomHistoryItem[]>(initialRooms);

  const [mediaUrl, setMediaUrl] = useState('');
  const [legalConfirmed, setLegalConfirmed] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  }

  async function handleCreateRoom(event: FormEvent) {
    event.preventDefault();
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
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-[#0b0f17] to-slate-950">
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Film className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="text-lg font-bold tracking-tight">ArWatcher</span>
              <span className="ml-2 hidden rounded-md border border-slate-700 px-1.5 py-0.5 text-[11px] text-slate-300 sm:inline">
                Watch &amp; Discuss
              </span>
            </div>
          </Link>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-medium text-white">{user.displayName}</p>
                <p className="hidden text-xs text-slate-400 sm:block">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Keluar
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Masuk / Daftar
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8"
        >
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Room Privat Berkode • Kontrol Host • Tandai Momen
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Nonton bareng tetap sinkron, momen penting tercatat rapi.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Satu host mengontrol play, pause, dan seek. Peserta mengikuti tanpa drift, berdiskusi di chat,
              menandai detik penting lewat <strong>Tandai Momen</strong>, lalu mengekspor catatan sesi belajar.
            </p>
            {!user && (
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Mulai Sekarang
                </Link>
                <Link
                  href="/login?next=/room/DEMK42"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-5 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-500"
                >
                  Coba Room Demo DEMK42
                </Link>
              </div>
            )}
          </div>
        </motion.section>

        {user && (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
                <div className="mb-4 flex items-center gap-2.5">
                  <PlusCircle className="h-5 w-5 text-amber-400" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-white">Buat Room Baru</h2>
                </div>

                <form onSubmit={handleCreateRoom} className="space-y-4">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label htmlFor="mediaUrl" className="text-sm font-medium text-slate-200">
                        URL Video (YouTube, MP4/HLS HTTPS, atau Demo Lokal)
                      </label>
                      <button
                        type="button"
                        onClick={() => setMediaUrl('/demo/sample.mp4')}
                        className="text-xs font-medium text-amber-400 hover:text-amber-300"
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
                      onChange={(e) => setMediaUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... atau /demo/sample.mp4"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-300">
                    <input
                      type="checkbox"
                      checked={legalConfirmed}
                      onChange={(e) => setLegalConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-amber-500 focus:ring-amber-400"
                    />
                    <span>
                      Saya menyatakan sumber video ini legal, memiliki izin penayangan/edukasi, dan bukan
                      tautan bajakan.
                    </span>
                  </label>

                  {createError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-sm text-rose-200"
                    >
                      {createError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={createLoading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
                  >
                    {createLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Buat Room &amp; Jadi Host
                  </button>
                </form>
              </section>

              <section className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
                <div>
                  <div className="mb-4 flex items-center gap-2.5">
                    <Users className="h-5 w-5 text-sky-400" aria-hidden="true" />
                    <h2 className="text-lg font-semibold text-white">Gabung Room Privat</h2>
                  </div>

                  <form onSubmit={handleJoinRoom} className="space-y-4">
                    <div>
                      <label htmlFor="joinCode" className="mb-1.5 block text-sm font-medium text-slate-200">
                        Kode Room (6 karakter)
                      </label>
                      <input
                        id="joinCode"
                        name="joinCode"
                        type="text"
                        required
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="Contoh: DEMK42"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-base uppercase tracking-widest text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                    </div>

                    {joinError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-sm text-rose-200"
                      >
                        {joinError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={joinLoading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
                    >
                      {joinLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      Gabung ke Room
                    </button>
                  </form>
                </div>

                <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-300">
                  Ingin langsung mencoba? Gabung room demo{' '}
                  <button
                    type="button"
                    onClick={() => setJoinCode('DEMK42')}
                    className="font-mono font-semibold text-amber-400 underline underline-offset-2 hover:text-amber-300"
                  >
                    DEMK42
                  </button>{' '}
                  yang sudah terisi contoh klip lokal dan penanda momen.
                </div>
              </section>
            </div>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <History className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-white">Riwayat Room Saya</h2>
                </div>
                <span className="text-xs text-slate-400">{rooms.length} room</span>
              </div>

              {rooms.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
                  Belum ada riwayat room. Buat room baru atau gabung dengan kode 6 karakter.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {rooms.map((room) => (
                    <article
                      key={room.code}
                      className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-4"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="font-mono text-base font-bold tracking-wider text-white">
                            {room.code}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              room.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {room.status === 'active' ? 'Aktif' : 'Tertutup (Baca-saja)'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Peran: <span className="font-medium text-slate-200">{room.role}</span> •{' '}
                          {room.mediaType.toUpperCase()} • Host: {room.hostName}
                        </p>
                        <div className="mt-2 flex items-center gap-3 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Bookmark className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                            {room.bookmarkCount} momen
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {new Date(room.createdAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        <Link
                          href={`/room/${room.code}`}
                          className="flex-1 rounded-lg bg-slate-800 px-3 py-1.5 text-center text-xs font-medium text-white transition hover:bg-slate-700"
                        >
                          {room.status === 'active' ? 'Buka Room' : 'Lihat Catatan'}
                        </Link>
                        <a
                          href={`/api/rooms/${room.code}/export?format=md`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500"
                          title="Ekspor catatan Markdown"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          .md
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
