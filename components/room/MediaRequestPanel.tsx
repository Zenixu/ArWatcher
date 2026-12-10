'use client';

import { Check, Film, ListVideo, Lock, Play, Search, Send, Upload, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { mediaLabel } from '@/lib/shared/format';
import { buildYouTubeWatchUrl, type YouTubePick } from '@/lib/media/youtube-catalog';
import type { MediaRequestItem } from '@/server/types';
import { VideoPicker } from './VideoPicker';

export type MediaLibraryItem = {
  id: string;
  url: string;
  label: string;
  type: 'youtube' | 'mp4' | 'hls';
};

export type UploadState = {
  fileName: string;
  percent: number;
  phase: 'uploading' | 'processing';
};

type MediaRequestPanelProps = {
  isHost: boolean;
  currentMediaUrl: string;
  requests: MediaRequestItem[];
  library: MediaLibraryItem[];
  disabled: boolean;
  allowRequests: boolean;
  uploadState: UploadState | null;
  onRequest: (mediaUrl: string) => void;
  onDecision: (requestId: string, mediaUrl: string, accept: boolean) => void;
  onQueueNext: (requestId: string) => void;
  onQueueAdvance: () => void;
  onSelect: (item: MediaLibraryItem) => void;
  onUpload: (file: File, kind: 'video' | 'subtitle') => void;
};

const STATUS_LABEL = {
  pending: 'Menunggu',
  accepted: 'Diantrekan',
  rejected: 'Ditolak',
} as const;

/** Shared watch queue: members propose media, host orders and starts it for everyone. */
export function MediaRequestPanel({
  isHost,
  currentMediaUrl,
  requests,
  library,
  disabled,
  allowRequests,
  uploadState,
  onRequest,
  onDecision,
  onQueueNext,
  onQueueAdvance,
  onSelect,
  onUpload,
}: MediaRequestPanelProps) {
  const [mediaUrl, setMediaUrl] = useState('');
  const [sent, setSent] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Guests cannot queue anything while the host has requests turned off.
  const requestsBlocked = !isHost && !allowRequests;
  const controlsDisabled = disabled || requestsBlocked;

  /** Submits a proposed URL, then clears the input for the next request. */
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = mediaUrl.trim();
    if (!trimmed || requestsBlocked) return;
    onRequest(trimmed);
    setSent(true);
    setMediaUrl('');
  }

  /** Plays the picked video for the host, or sends it to the host queue for guests. */
  function handlePick(item: YouTubePick) {
    const url = buildYouTubeWatchUrl(item.videoId);
    if (!url || requestsBlocked) return;
    if (isHost) {
      onSelect({ id: `yt-${item.videoId}`, url, label: item.title, type: 'youtube' });
    } else {
      onRequest(url);
      setSent(true);
    }
    setPickerOpen(false);
  }

  const nowPlaying = library.find((item) => item.url === currentMediaUrl);
  const upcoming = requests.filter((item) => item.status === 'accepted');
  const pending = requests.filter((item) => item.status === 'pending');
  const rejected = requests.filter((item) => item.status === 'rejected');

  /** Renders one queue entry with host-only decision controls. */
  function renderRequest(request: MediaRequestItem, index: number) {
    return (
      <li
        key={request.id}
        className={`surface-inset flex items-center gap-3 rounded-xl px-3 py-2.5 ${
          request.status === 'rejected' ? 'opacity-60' : ''
        }`}
      >
        <span className="mono w-5 shrink-0 text-xs text-muted">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="media-surface flex h-9 w-14 shrink-0 items-center justify-center rounded-lg">
          <Film className="h-4 w-4 text-muted" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-white">{mediaLabel(request.mediaUrl)}</p>
          <p className="text-[11px] text-muted">
            {request.displayName} · <span className="text-[var(--moment-text)]">{STATUS_LABEL[request.status]}</span>
          </p>
        </div>
        {isHost && request.status !== 'rejected' && (
          <div className="flex shrink-0 gap-1.5">
            {request.status === 'pending' && (
              <button
                type="button"
                onClick={() => onQueueNext(request.id)}
                aria-label={`Antrekan ${mediaLabel(request.mediaUrl)}`}
                className="btn-base btn-secondary min-h-11 px-2.5 text-[11px]"
              >
                Berikutnya
              </button>
            )}
            <button
              type="button"
              onClick={() => onDecision(request.id, request.mediaUrl, true)}
              aria-label={`Putar sekarang ${mediaLabel(request.mediaUrl)}`}
              className="btn-base btn-primary min-h-11 shrink-0 px-2.5 text-[11px]"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Sekarang
            </button>
            <button
              type="button"
              onClick={() => onDecision(request.id, request.mediaUrl, false)}
              aria-label={`Tolak ${mediaLabel(request.mediaUrl)}`}
              className="btn-base btn-danger h-11 w-11 shrink-0 px-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
        {!isHost && request.status === 'accepted' && (
          <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
        )}
      </li>
    );
  }

  return (
    <section className="rounded-[20px] border border-[var(--line-glass)] bg-[var(--glass)] p-4 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListVideo className="h-4 w-4 text-moment" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Antrean Tonton</h2>
          <span className="chip">{requests.length}</span>
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onQueueAdvance}
            disabled={disabled || upcoming.length === 0}
            className="btn-base btn-secondary min-h-10 px-3 text-xs"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Putar berikutnya
          </button>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          disabled={controlsDisabled}
          aria-expanded={pickerOpen}
          className="btn-base btn-primary min-h-12 w-full justify-start gap-2 px-3 text-sm"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          Cari video di YouTube
        </button>
        <label
          className={`btn-base btn-secondary min-h-11 w-full justify-start px-3 text-xs ${
            controlsDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
          }`}
        >
          <Upload className="h-4 w-4 text-moment" aria-hidden="true" />
          Upload film dari HP atau laptop (MP4/MKV)
          <input
            type="file"
            accept="video/mp4,video/webm,video/x-matroska,.mp4,.m4v,.mov,.mkv,.webm"
            disabled={controlsDisabled || uploadState !== null}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file, 'video');
              event.target.value = '';
            }}
          />
        </label>
        <p className="text-[11px] leading-relaxed text-muted">
          Ketik judul, pilih video, lalu tekan Putar (host) atau Kirim (peserta). Link YouTube
          atau file .mp4 juga bisa ditempel di kolom bawah.
        </p>
      </div>
      <div className="mt-4 space-y-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-widest text-muted uppercase">Diputar</p>
          {nowPlaying ? (
            <div className="surface-inset flex items-center gap-3 rounded-xl px-3 py-2.5">
              <span className="media-surface flex h-9 w-14 shrink-0 items-center justify-center rounded-lg">
                <Film className="h-4 w-4 text-muted" aria-hidden="true" />
              </span>
              <p className="min-w-0 flex-1 truncate text-xs font-medium text-white">{nowPlaying.label}</p>
              <span className="chip chip-sync">Sekarang</span>
            </div>
          ) : (
            <p className="text-xs text-muted">Belum ada media diputar.</p>
          )}
        </div>

        {upcoming.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-widest text-muted uppercase">
              Berikutnya · {upcoming.length}
            </p>
            <ol className="space-y-2">{upcoming.map(renderRequest)}</ol>
          </div>
        )}

        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-widest text-muted uppercase">
            Request · {pending.length}
          </p>
          {pending.length === 0 ? (
            <p className="surface-inset rounded-xl px-3 py-3 text-xs text-muted">
              Belum ada request. Kirim video atau upload film untuk mulai antrean.
            </p>
          ) : (
            <ol className="space-y-2">{pending.map(renderRequest)}</ol>
          )}
        </div>

        {rejected.length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer text-muted">Ditolak ({rejected.length})</summary>
            <ol className="mt-2 space-y-2">{rejected.map(renderRequest)}</ol>
          </details>
        )}
      </div>

      {requestsBlocked && (
        <p
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--line-subtle)] bg-[var(--bg-raised)] px-3 py-2 text-xs text-secondary"
        >
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--danger)]" aria-hidden="true" />
          Host menonaktifkan request di room ini. Kamu tetap bisa menonton dan chat.
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-4 flex gap-2 border-t border-[var(--line-subtle)] pt-4">
        <input
          type="text"
          value={mediaUrl}
          disabled={controlsDisabled}
          onChange={(event) => {
            setMediaUrl(event.target.value);
            setSent(false);
          }}
          placeholder="URL YouTube, MP4, atau HLS"
          aria-label="URL request tonton"
          className="field-base min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={controlsDisabled || !mediaUrl.trim()}
          className="btn-base btn-secondary shrink-0 px-3"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Kirim
        </button>
      </form>

      {sent && <p className="mt-2 text-xs text-success" role="status">Request masuk antrean.</p>}

      {library.length > 0 && (
        <div className="mt-4 border-t border-[var(--line-subtle)] pt-3">
          <p className="text-[11px] font-semibold tracking-widest text-muted uppercase">
            Dipakai di room ini
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {library.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={controlsDisabled}
                onClick={() => (isHost ? onSelect(item) : onRequest(item.url))}
                title={item.url}
                className="btn-base btn-secondary max-w-full min-h-10 px-2.5 text-[11px]"
              >
                {isHost ? 'Putar · ' : 'Request · '}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}


      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pilih video YouTube"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-3 sm:items-center"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="glass-float max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-[20px] p-4"
            onClick={(event) => event.stopPropagation()}
          >
            <VideoPicker
              disabled={controlsDisabled || uploadState !== null}
              isHost={isHost}
              onPick={handlePick}
              onClose={() => setPickerOpen(false)}
            />
          </div>
        </div>
      )}

      {uploadState && (
        <div className="mt-3" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="truncate text-secondary">{uploadState.fileName}</span>
            <span className="shrink-0 font-medium text-[var(--moment-text)]">
              {uploadState.phase === 'processing' ? 'Memproses video…' : `${uploadState.percent}%`}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--bg-raised)]">
            <div
              className="h-full rounded-full bg-moment transition-[width] duration-200"
              style={{ width: `${uploadState.phase === 'processing' ? 100 : uploadState.percent}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
