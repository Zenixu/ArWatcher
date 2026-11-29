'use client';

import { Check, Film, ListVideo, Play, Send, Upload, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { mediaLabel } from '@/lib/format';
import type { MediaRequestItem } from '@/server/types';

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
  requests: MediaRequestItem[];
  library: MediaLibraryItem[];
  disabled: boolean;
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

/**
 * Watch queue: guests send films, hosts put them in order or play them immediately.
 *
 * @param isHost Whether the current user controls the room.
 * @param requests Ordered queue shared with everyone in the room.
 * @param library Videos already seen in this room.
 * @param disabled True for read-only rooms.
 * @param uploadState Current upload progress, or null when idle.
 * @param onRequest Sends a guest proposal.
 * @param onDecision Plays now or rejects a request (host).
 * @param onQueueNext Adds a request to the upcoming queue (host).
 * @param onQueueAdvance Plays the next accepted request immediately (host).
 * @param onSelect Plays a library item directly (host).
 * @param onUpload Uploads a local video or subtitle file.
 * @returns Rendered queue panel.
 */
export function MediaRequestPanel({
  isHost,
  requests,
  library,
  disabled,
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

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = mediaUrl.trim();
    if (!trimmed) return;
    onRequest(trimmed);
    setSent(true);
    setMediaUrl('');
  }

  return (
    <section className="border-t border-slate-800 pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListVideo className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Antrean Tonton</h2>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
            {requests.length}
          </span>
        </div>
        {isHost &&
          (requests.length > 0 ? (
            <button
              type="button"
              onClick={onQueueAdvance}
              disabled={disabled || !requests.some((item) => item.status === 'accepted')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-50"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              Putar berikutnya
            </button>
          ) : (
            <span className="text-[11px] text-slate-500">Host mengatur urutan</span>
          ))}
      </div>

      {requests.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">
          Belum ada request. Kirim video atau upload film untuk mulai antrean.
        </p>
      ) : (
        <ol className="mt-3 space-y-2">
          {requests.map((request, index) => (
            <li
              key={request.id}
              className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${
                request.status === 'rejected'
                  ? 'border-slate-800 bg-transparent opacity-60'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <span className="w-5 shrink-0 font-mono text-xs text-slate-500">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded bg-slate-800/70">
                <Film className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-100">{mediaLabel(request.mediaUrl)}</p>
                <p className="text-[11px] text-slate-500">
                  {request.displayName} · <span className="text-amber-300/80">{STATUS_LABEL[request.status]}</span>
                </p>
              </div>
              {isHost && request.status !== 'rejected' && (
                <div className="flex shrink-0 gap-1.5">
                  {request.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => onQueueNext(request.id)}
                      title="Putar berikutnya"
                      aria-label={`Antrekan ${mediaLabel(request.mediaUrl)}`}
                      className="inline-flex min-h-11 items-center rounded-lg border border-slate-700 px-2.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      Berikutnya
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDecision(request.id, request.mediaUrl, true)}
                    title="Putar sekarang"
                    aria-label={`Putar sekarang ${mediaLabel(request.mediaUrl)}`}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-amber-500 px-2.5 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecision(request.id, request.mediaUrl, false)}
                    title="Tolak request"
                    aria-label={`Tolak ${mediaLabel(request.mediaUrl)}`}
                    className="inline-flex min-h-11 items-center rounded-lg px-2 text-slate-400 transition-colors hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
              {!isHost && request.status === 'accepted' && (
                <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2 border-t border-slate-800 pt-4">
        <input
          type="text"
          value={mediaUrl}
          disabled={disabled}
          onChange={(event) => {
            setMediaUrl(event.target.value);
            setSent(false);
          }}
          placeholder="URL YouTube, MP4, atau HLS"
          aria-label="URL request tonton"
          className="min-h-11 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled || !mediaUrl.trim()}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-700 px-3 text-sm font-medium text-slate-200 transition-colors hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Kirim
        </button>
      </form>

      {sent && <p className="mt-2 text-xs text-emerald-300">Request masuk antrean.</p>}

      {library.length > 0 && (
        <div className="mt-4 border-t border-slate-800 pt-3">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500">DIPAKAI DI ROOM INI</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {library.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => (isHost ? onSelect(item) : onRequest(item.url))}
                title={item.url}
                className="max-w-full truncate rounded-lg border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300 transition-colors hover:border-amber-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
              >
                {isHost ? 'Putar · ' : 'Request · '}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-2 border-t border-slate-800 pt-3 sm:grid-cols-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-800 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-amber-400">
          <Upload className="h-4 w-4 text-amber-400" aria-hidden="true" />
          Upload film (MP4/MKV)
          <input
            type="file"
            accept="video/mp4,video/webm,video/x-matroska,.mp4,.m4v,.mov,.mkv,.webm"
            disabled={disabled || uploadState !== null}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file, 'video');
              event.target.value = '';
            }}
          />
        </label>
        {isHost && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-800 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-amber-400">
            <Upload className="h-4 w-4 text-amber-400" aria-hidden="true" />
            Pasang subtitle
            <input
              type="file"
              accept=".vtt,.srt,text/vtt"
              disabled={disabled || uploadState !== null}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onUpload(file, 'subtitle');
                event.target.value = '';
              }}
            />
          </label>
        )}
      </div>

      {uploadState && (
        <div className="mt-3" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="truncate text-slate-300">{uploadState.fileName}</span>
            <span className="shrink-0 font-medium text-amber-300">
              {uploadState.phase === 'processing' ? 'Memproses video…' : `${uploadState.percent}%`}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-amber-400 transition-[width] duration-200"
              style={{ width: `${uploadState.phase === 'processing' ? 100 : uploadState.percent}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
