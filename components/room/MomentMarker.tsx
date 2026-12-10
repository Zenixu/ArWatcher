'use client';

import { Bookmark, Check, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BOOKMARK_MAX_LENGTH } from '@/lib/shared/constants';
import { formatTimestampSec } from '@/lib/shared/format';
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
  /** Extra classes for the card, used to stretch it inside the desktop rail. */
  className?: string;
};

/** Session notes pinned to the shared playback timeline. */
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
  className = '',
}: MomentMarkerProps) {
  const [note, setNote] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  /** Pins the current synced second with a short note. */
  function handleAdd(event: FormEvent) {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed || isMuted || readOnly) return;
    onAddBookmark(trimmed);
    setNote('');
  }

  /** Selects a note; host playback seeks to that moment. */
  function selectBookmark(bookmark: BookmarkItem) {
    setSelectedId(bookmark.id);
    if (isHost && !readOnly) onHostSeekBookmark(bookmark.positionSec);
  }

  /** Opens the inline editor for one note. */
  function startEdit(bookmark: BookmarkItem) {
    setEditingId(bookmark.id);
    setEditDraft(bookmark.note);
  }

  /** Saves a non-empty edited note. */
  function saveEdit(bookmarkId: string) {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onUpdateBookmark(bookmarkId, trimmed);
    setEditingId(null);
  }

  return (
    <section
      className={`flex flex-col rounded-[20px] border border-[var(--line-glass)] bg-[var(--glass)] p-4 backdrop-blur-xl ${className}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-moment" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Tandai Momen</h2>
        </div>
        <span className="chip chip-amber">{bookmarks.length} momen</span>
      </div>

      {!readOnly && (
        <form onSubmit={handleAdd} className="mb-4 flex gap-2">
          <input
            type="text"
            value={note}
            maxLength={BOOKMARK_MAX_LENGTH}
            disabled={isMuted}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              isMuted ? 'Dinonaktifkan saat mute' : 'Catat momen pada detik sinkron saat ini...'
            }
            className="field-base min-w-0 flex-1 text-sm"
          />
          <button
            type="submit"
            disabled={isMuted || !note.trim()}
            className="btn-base btn-primary shrink-0 px-3"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tandai
          </button>
        </form>
      )}

      {bookmarks.length === 0 ? (
        <p className="surface-inset rounded-xl border-dashed px-4 py-6 text-center text-xs leading-relaxed text-muted">
          Belum ada momen tersimpan. Tandai bagian yang ingin dibahas lagi.
        </p>
      ) : (
        <ol className="relative max-h-96 space-y-3 overflow-y-auto border-l border-[var(--moment)]/25 pl-4 pr-1">
          {bookmarks.map((item) => {
            const canModify = !readOnly && (isHost || item.userId === currentUserId);
            const isSelected = selectedId === item.id;
            const isEditing = editingId === item.id;

            return (
              <li key={item.id} className="relative">
                <span
                  className={`absolute -left-[21px] top-2 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-void)] ${
                    isSelected ? 'bg-moment timeline-marker' : 'bg-moment/60'
                  }`}
                  aria-hidden="true"
                />
                <div
                  className={`rounded-xl border px-3 py-2 transition-colors ${
                    isSelected
                      ? 'border-[var(--moment)]/50 bg-[var(--moment)]/10'
                      : 'border-[var(--line-subtle)] bg-[rgb(2_6_23_/_60%)]'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => selectBookmark(item)}
                      className="flex min-h-11 min-w-0 flex-1 items-start gap-2 text-left"
                    >
                      <span className="mono shrink-0 rounded-md bg-[var(--moment)]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--moment-text)]">
                        {formatTimestampSec(item.positionSec)}
                      </span>
                      <span className="min-w-0 flex-1">
                        {!isEditing && (
                          <span className="block break-words text-sm leading-snug text-white">
                            {item.note}
                          </span>
                        )}
                        <span className="mt-1 block text-[11px] text-muted">
                          oleh {item.displayName}
                          {isHost && !readOnly ? ' · Lompat ke momen' : ''}
                        </span>
                      </span>
                      {isHost && !readOnly && (
                        <Play className="h-3.5 w-3.5 shrink-0 text-moment" aria-hidden="true" />
                      )}
                    </button>

                    {canModify && !isEditing && (
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label="Edit penanda"
                          className="flex h-11 w-11 items-center justify-center rounded-xl text-muted transition-colors hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBookmark(item.id)}
                          aria-label="Hapus penanda"
                          className="flex h-11 w-11 items-center justify-center rounded-xl text-muted transition-colors hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={editDraft}
                        maxLength={BOOKMARK_MAX_LENGTH}
                        onChange={(event) => setEditDraft(event.target.value)}
                        className="field-base min-w-0 flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        aria-label="Simpan perubahan"
                        className="btn-base btn-sync h-11 w-11 shrink-0 px-0"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Batal edit"
                        className="btn-base btn-secondary h-11 w-11 shrink-0 px-0"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
