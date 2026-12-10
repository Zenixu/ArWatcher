'use client';

import { Loader2, Play, Search, X } from 'lucide-react';
import { useCallback, useState, type FormEvent } from 'react';
import { YOUTUBE_CATALOG, youTubeThumbnailUrl, type YouTubePick } from '@/lib/media/youtube-catalog';

type VideoPickerProps = {
  disabled: boolean;
  isHost: boolean;
  onPick: (item: YouTubePick) => void;
  onClose: () => void;
};

/**
 * Thumbnail-first YouTube picker: host clicks to play, guests click to request.
 * Search hits `/api/youtube/search`, which falls back to a curated catalog without an API key.
 *
 * @param disabled Blocks picking while an upload or read-only room is active.
 * @param isHost Only changes the action hint; the parent decides play vs request.
 * @param onPick Called with the selected video.
 * @param onClose Closes the picker.
 * @returns Search field and thumbnail grid.
 */
export function VideoPicker({ disabled, isHost, onPick, onClose }: VideoPickerProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<YouTubePick[]>(YOUTUBE_CATALOG);
  // null = belum ada pencarian; katalog awal hanya contoh cepat.
  const [source, setSource] = useState<'curated' | 'youtube' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (term: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(term)}`);
      const data = (await res.json().catch(() => null)) as
        | { items?: YouTubePick[]; source?: 'curated' | 'youtube'; error?: { message?: string } }
        | null;
      if (!res.ok) throw new Error(data?.error?.message || 'Gagal mencari video');
      setItems(data?.items ?? []);
      setSource(data?.source ?? null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal mencari video');
    } finally {
      setLoading(false);
    }
  }, []);

  /** Runs a new search from the form. */
  function handleSearch(event: FormEvent) {
    event.preventDefault();
    void search(query);
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-white">
          Cari video di YouTube
          <span className="ml-1.5 font-normal text-muted">
            {isHost ? '· klik hasil untuk langsung putar' : '· klik hasil untuk minta ke host'}
          </span>
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemilih video"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSearch} className="mt-2 flex gap-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari judul video"
          aria-label="Cari video YouTube"
          className="field-base"
        />
        <button type="submit" disabled={loading} className="btn-base btn-secondary shrink-0 px-3">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          Cari
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}

      {source === null && (
        <p className="mt-3 text-[11px] text-muted">Pilihan cepat — atau ketik judul di atas.</p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((item) => (
          <button
            key={item.videoId}
            type="button"
            disabled={disabled}
            onClick={() => onPick(item)}
            className="group overflow-hidden rounded-lg border border-[var(--line-subtle)] bg-[var(--bg-raised)] text-left transition-colors hover:border-[var(--moment)] disabled:opacity-50"
          >
            <span className="relative block aspect-video bg-[var(--bg-void)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- remote YouTube thumbnails, no Next image loader needed */}
              <img
                src={youTubeThumbnailUrl(item.videoId)}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                <Play className="h-6 w-6 text-white" aria-hidden="true" />
              </span>
            </span>
            <span className="block px-2 py-1.5">
              <span className="line-clamp-2 block text-[11px] leading-snug font-semibold text-white">
                {item.title}
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-muted">{item.channel}</span>
            </span>
          </button>
        ))}
      </div>

      {!loading && items.length === 0 && !error && (
        <p className="mt-3 text-xs text-muted">Tidak ada video yang cocok.</p>
      )}
      {source === 'curated' && (
        <p className="mt-2 text-[10px] text-muted">
          YouTube sedang tidak bisa dihubungi. Ini video pilihan yang tetap bisa diputar.
        </p>
      )}
    </div>
  );
}
