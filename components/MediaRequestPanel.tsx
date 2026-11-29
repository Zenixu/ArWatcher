'use client';

import { Check, Film, Send, Upload, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
  onSelect: (item: MediaLibraryItem) => void;
  onUpload: (file: File, kind: 'video' | 'subtitle') => void;
};

/**
 * In-app media picker: guests request or upload, hosts accept and switch videos.
 *
 * @param isHost Whether the current user controls the room.
 * @param requests Pending guest requests shown to the host.
 * @param library Videos available to click without leaving the room.
 * @param disabled True for read-only rooms.
 * @param uploadState Current upload progress, or null when idle.
 * @param onRequest Sends a guest proposal.
 * @param onDecision Sends the host decision.
 * @param onSelect Plays a library item directly as host.
 * @param onUpload Uploads a local video or subtitle file.
 * @returns Rendered picker panel.
 */
export function MediaRequestPanel({
  isHost,
  requests,
  library,
  disabled,
  uploadState,
  onRequest,
  onDecision,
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
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center gap-2">
        <Film className="h-4 w-4 text-amber-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-white">Request Tonton</h2>
      </div>

      {isHost ? (
        requests.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">Belum ada request dari peserta.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {requests.map((request) => (
              <div key={request.id} className="rounded-xl border border-slate-700 bg-slate-950 p-3">
                <p className="text-xs font-medium text-amber-300">{request.displayName}</p>
                <p className="mt-1 break-all text-xs text-slate-400">{request.mediaUrl}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onDecision(request.id, request.mediaUrl, true)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Putar bareng
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecision(request.id, request.mediaUrl, false)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-700 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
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
            className="min-h-11 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={disabled || !mediaUrl.trim()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-amber-500 px-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Kirim
          </button>
        </form>
      )}

      {!isHost && sent && (
        <p className="mt-2 text-xs text-emerald-300">Request terkirim ke host.</p>
      )}

      <div className="mt-4 border-t border-slate-800 pt-3">
        <p className="text-xs font-semibold tracking-wide text-slate-400">PILIH DARI DAFTAR</p>
        {library.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">Belum ada video di daftar room.</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {library.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => (isHost ? onSelect(item) : onRequest(item.url))}
                title={item.url}
                className="max-w-full truncate rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 transition-colors hover:border-amber-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
              >
                {isHost ? 'Putar · ' : 'Request · '}
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-2 border-t border-slate-800 pt-3 sm:grid-cols-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400">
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
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400">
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
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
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
