'use client';

import { Globe, Loader2, Search } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type { SessionPayload } from '@/lib/auth/session';

export type PublicRoomItem = {
  code: string;
  title: string | null;
  mediaType: 'youtube' | 'mp4' | 'hls';
  hostName: string;
  memberCount: number;
  expiresAt: string;
  createdAt: string;
};

const monoStyle = {
  fontFamily: 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

const errorBannerClass =
  'rounded-lg border border-[var(--moment)]/40 bg-[var(--moment-soft)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)]';

type PublicRoomGridProps = {
  user: SessionPayload | null;
  filteredPublicRooms: PublicRoomItem[];
  publicQuery: string;
  setPublicQuery: Dispatch<SetStateAction<string>>;
  publicError: string | null;
  publicLoading: boolean;
  joiningCode: string | null;
  handleJoinPublicRoom: (code: string) => Promise<void>;
};

/**
 * Public-room grid with search. Fetching and joining stay in HomeDashboard;
 * this only renders the rooms it is given.
 */
export function PublicRoomGrid({
  user,
  filteredPublicRooms,
  publicQuery,
  setPublicQuery,
  publicError,
  publicLoading,
  joiningCode,
  handleJoinPublicRoom,
}: PublicRoomGridProps) {
  return (
    <section
      id="room-publik"
      className="rise panel-card scroll-mt-20 rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4 sm:p-5"
      style={{ animationDelay: '120ms' }}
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
    </section>
  );
}
