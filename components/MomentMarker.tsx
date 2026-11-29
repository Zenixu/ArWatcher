'use client';

import { Bookmark, Check, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BOOKMARK_MAX_LENGTH } from '@/lib/constants';
import { formatTimestampSec } from '@/lib/format';
import type { BookmarkItem } from '@/server/types';

type MomentMarkerProps = {
  bookmarks: BookmarkItem[];
  currentUserId: string;
  isHost: boolean;
  isMuted: boolean;
  readOnly: boolean;
  onAddBookmark: (note: string) => void;
  onUpdateBookmark: (bookmarkId: string, note: string) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onHostSeekBookmark: (positionSec: number) => void;
};

export function MomentMarker({
  bookmarks,
  currentUserId,
  isHost,
  isMuted,
  readOnly,
  onAddBookmark,
  onUpdateBookmark,
  onDeleteBookmark,
  onHostSeekBookmark,
}: MomentMarkerProps) {
  const [note, setNote] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed || isMuted || readOnly) return;
    onAddBookmark(trimmed);
    setNote('');
  }

  function startEdit(bookmark: BookmarkItem) {
    setEditingId(bookmark.id);
    setEditDraft(bookmark.note);
  }

  function saveEdit(bookmarkId: string) {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onUpdateBookmark(bookmarkId, trimmed);
    setEditingId(null);
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Tandai Momen</h2>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
            {bookmarks.length}
          </span>
        </div>
      </div>

      {!readOnly && (
        <form onSubmit={handleAdd} className="mb-3 flex gap-2">
          <input
            type="text"
            value={note}
            maxLength={BOOKMARK_MAX_LENGTH}
            disabled={isMuted}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isMuted
                ? 'Dinonaktifkan saat mute'
                : 'Catat momen pada detik sinkron saat ini...'
            }
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isMuted || !note.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tandai
          </button>
        </form>
      )}

      {bookmarks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
          Belum ada penanda momen. Tambahkan catatan untuk menandai bagian penting video.
        </p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {bookmarks.map((item) => {
            const canModify = !readOnly && (isHost || item.userId === currentUserId);
            const isSelected = selectedId === item.id;
            const isEditing = editingId === item.id;

            return (
              <li
                key={item.id}
                className={`rounded-xl border p-2.5 transition ${
                  isSelected
                    ? 'border-amber-400/70 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-950/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      if (isHost && !readOnly) {
                        onHostSeekBookmark(item.positionSec);
                      }
                    }}
                    className="flex flex-1 items-start gap-2 text-left"
                  >
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                      {isHost && !readOnly && <Play className="h-2.5 w-2.5" aria-hidden="true" />}
                      {formatTimestampSec(item.positionSec)}
                    </span>
                    <div className="min-w-0 flex-1">
                      {!isEditing && (
                        <p className="break-words text-xs font-medium text-slate-100">{item.note}</p>
                      )}
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        oleh {item.displayName}
                        {!isHost && !readOnly ? ' • Hanya host yang dapat seek' : ''}
                      </p>
                    </div>
                  </button>

                  {canModify && !isEditing && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label="Edit penanda"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBookmark(item.id)}
                        aria-label="Hapus penanda"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {isEditing && (
                  <div className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={editDraft}
                      maxLength={BOOKMARK_MAX_LENGTH}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => saveEdit(item.id)}
                      aria-label="Simpan perubahan"
                      className="rounded-lg bg-emerald-500 p-1.5 text-slate-950 hover:bg-emerald-400"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Batal edit"
                      className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
