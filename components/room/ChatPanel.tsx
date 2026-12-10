'use client';

import { MessageSquare, Send, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CHAT_MAX_LENGTH } from '@/lib/shared/constants';
import type { ChatMessageItem } from '@/server/types';

type ChatPanelProps = {
  messages: ChatMessageItem[];
  hasOlder: boolean;
  loadingOlder: boolean;
  isMuted: boolean;
  readOnly: boolean;
  floating?: boolean;
  /** Stretches the panel to its parent height instead of a fixed card. */
  fill?: boolean;
  onClose?: () => void;
  onLoadOlder: () => void;
  onSendMessage: (body: string) => void;
};

/** Chat panel used both as a floating desktop drawer and mobile sheet body. */
export function ChatPanel({
  messages,
  hasOlder,
  loadingOlder,
  isMuted,
  readOnly,
  floating = false,
  fill = false,
  onClose,
  onLoadOlder,
  onSendMessage,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');

  /** Sends trimmed draft only when the member is allowed to write. */
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isMuted || readOnly) return;
    onSendMessage(trimmed);
    setDraft('');
  }

  return (
    <section
      className={
        fill
          ? 'flex h-full min-h-0 flex-col p-4'
          : floating
            ? 'flex h-full flex-col p-4 sm:p-5'
            : 'flex h-[360px] flex-col rounded-[20px] border border-[var(--line-glass)] bg-[var(--glass)] p-4 backdrop-blur-xl'
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-moment" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Chat Room</h2>
        </div>
        <div className="flex items-center gap-2">
          {hasOlder && (
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="min-h-11 shrink-0 px-2 text-xs font-medium whitespace-nowrap text-sync hover:text-white disabled:opacity-50"
            >
              {loadingOlder ? 'Memuat...' : 'Muat pesan lama'}
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup chat"
              className="btn-base btn-secondary h-11 w-11 px-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <div className="surface-inset rounded-xl px-4 py-8 text-center text-xs text-muted">
            Belum ada pesan. Mulai diskusi di sini.
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="flex gap-2.5">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[11px] font-bold text-secondary"
              >
                {msg.displayName.trim().charAt(0).toUpperCase() || '?'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-xs font-semibold text-[var(--moment-text)]">
                    {msg.displayName}
                  </span>
                  <span className="mono shrink-0 text-[10px] text-muted">
                    {new Date(msg.createdAt).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="break-words text-sm leading-relaxed text-secondary">{msg.body}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {!readOnly && (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={draft}
            maxLength={CHAT_MAX_LENGTH}
            disabled={isMuted}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={
              isMuted ? 'Anda sedang di-mute oleh host' : 'Tulis pesan (maks 500 karakter)...'
            }
            className="field-base min-w-0 flex-1 text-sm"
          />
          <button
            type="submit"
            disabled={isMuted || !draft.trim()}
            aria-label="Kirim pesan"
            className="btn-base btn-primary h-11 w-11 shrink-0 px-0"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </section>
  );
}
