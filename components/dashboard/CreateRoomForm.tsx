'use client';

import { ArrowLeft, Loader2, LogIn, PlusCircle, Upload } from 'lucide-react';
import Link from 'next/link';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import type { SessionPayload } from '@/lib/auth/session';
import type { RoomHistoryItem } from './HistoryList';

const monoStyle = {
  fontFamily: 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

const inputClass =
  'w-full min-h-11 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-void)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none';

const errorBannerClass =
  'rounded-lg border border-[var(--moment)]/40 bg-[var(--moment-soft)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)]';

type CreateRoomFormProps = {
  user: SessionPayload | null;
  activeHostedRoom: RoomHistoryItem | undefined;
  createStep: 1 | 2;
  setCreateStep: Dispatch<SetStateAction<1 | 2>>;
  roomTitle: string;
  setRoomTitle: Dispatch<SetStateAction<string>>;
  visibility: 'private' | 'public';
  setVisibility: Dispatch<SetStateAction<'private' | 'public'>>;
  mediaUrl: string;
  setMediaUrl: Dispatch<SetStateAction<string>>;
  createLoading: boolean;
  createError: string | null;
  uploadProgress: { fileName: string; percent: number } | null;
  uploadedName: string | null;
  setUploadedName: Dispatch<SetStateAction<string | null>>;
  uploadError: string | null;
  setUploadError: Dispatch<SetStateAction<string | null>>;
  handleCreateRoom: (event: FormEvent) => Promise<void>;
  handleUploadFile: (file: File) => Promise<void>;
};

/**
 * Create-room panel: sign-in prompt for guests, otherwise the two-step form
 * (name/access, then video source) or the active-room notice.
 * State and handlers stay in HomeDashboard; this only renders them.
 */
export function CreateRoomForm({
  user,
  activeHostedRoom,
  createStep,
  setCreateStep,
  roomTitle,
  setRoomTitle,
  visibility,
  setVisibility,
  mediaUrl,
  setMediaUrl,
  createLoading,
  createError,
  uploadProgress,
  uploadedName,
  setUploadedName,
  uploadError,
  setUploadError,
  handleCreateRoom,
  handleUploadFile,
}: CreateRoomFormProps) {
  return !user ? (
      <section className="panel-card flex flex-col rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <PlusCircle className="h-5 w-5 text-[var(--sync)]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold">Buat room baru</h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          Masuk dulu untuk membuat room, memilih video, dan membagikan kode enam karakter ke
          peserta.
        </p>
        <div className="mt-auto pt-5">
          <Link
            href="/login?next=/dashboard"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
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
        </div>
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
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)] disabled:cursor-not-allowed disabled:border disabled:border-[var(--line-strong)] disabled:bg-[var(--bg-surface)] disabled:text-[var(--text-muted)]"
          >
            Lanjut atur video
          </button>
          {roomTitle.trim().length < 2 && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Isi nama room dulu, minimal 2 karakter.
            </p>
          )}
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
  );
}
