'use client';

import { Film, History, Loader2, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import type { Dispatch, SetStateAction } from 'react';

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

export type HistoryFilter = 'all' | 'active' | 'closed';

const monoStyle = {
  fontFamily: 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

const errorBannerClass =
  'rounded-lg border border-[var(--moment)]/40 bg-[var(--moment-soft)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)]';

type HistoryListProps = {
  visibleRooms: RoomHistoryItem[];
  filter: HistoryFilter;
  setFilter: Dispatch<SetStateAction<HistoryFilter>>;
  historyQuery: string;
  setHistoryQuery: Dispatch<SetStateAction<string>>;
  historyError: string | null;
  deletedNotice: string | null;
  setDeletedNotice: Dispatch<SetStateAction<string | null>>;
  confirmDeleteCode: string | null;
  setConfirmDeleteCode: Dispatch<SetStateAction<string | null>>;
  deletingCode: string | null;
  handleDeleteRoom: (room: RoomHistoryItem) => Promise<void>;
};

/**
 * Room-history list with status filter, search, and delete confirmation.
 * State and deletion stay in HomeDashboard; this only renders them.
 */
export function HistoryList({
  visibleRooms,
  filter,
  setFilter,
  historyQuery,
  setHistoryQuery,
  historyError,
  deletedNotice,
  setDeletedNotice,
  confirmDeleteCode,
  setConfirmDeleteCode,
  deletingCode,
  handleDeleteRoom,
}: HistoryListProps) {
  return (
    <section
      className="rise panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4 sm:p-5"
      style={{ animationDelay: '180ms' }}
    >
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
              ['closed', 'Selesai'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setFilter(value);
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
          onChange={(event) => setHistoryQuery(event.target.value)}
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
            {visibleRooms.map((room) => {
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
        </>
      )}
    </section>
  );
}
