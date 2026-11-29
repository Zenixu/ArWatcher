'use client';

import { MessageSquare, Send, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CHAT_MAX_LENGTH } from '@/lib/constants';
import type { ChatMessageItem } from '@/server/types';

type ChatPanelProps = {
  messages: ChatMessageItem[];
  hasOlder: boolean;
  loadingOlder: boolean;
  isMuted: boolean;
  readOnly: boolean;
  floating?: boolean;
  onClose?: () => void;
  onLoadOlder: () => void;
  onSendMessage: (body: string) => void;
};

export function ChatPanel({
  messages,
  hasOlder,
  loadingOlder,
  isMuted,
  readOnly,
  floating = false,
  onClose,
  onLoadOlder,
  onSendMessage,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');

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
        floating
          ? 'flex h-full flex-col p-4'
          : 'flex h-[360px] flex-col rounded-2xl border border-slate-800 bg-slate-900/80 p-4'
      }
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Chat Room</h2>
        </div>
        <div className="flex items-center gap-3">
          {hasOlder && (
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 disabled:opacity-50"
            >
              {loadingOlder ? 'Memuat...' : 'Muat pesan lama'}
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup chat"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition-colors hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            Belum ada pesan. Mulai diskusi di sini.
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-xl border border-slate-800/80 bg-slate-950/75 px-3 py-2"
            >
              <div className="mb-0.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-300">{msg.displayName}</span>
                <span className="text-[10px] text-slate-500">
                  {new Date(msg.createdAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="break-words text-xs leading-relaxed text-slate-100">{msg.body}</p>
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
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isMuted ? 'Anda sedang di-mute oleh host' : 'Tulis pesan (maks 500 karakter)...'
            }
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isMuted || !draft.trim()}
            aria-label="Kirim pesan"
            className="inline-flex items-center justify-center rounded-xl bg-amber-500 px-3 py-2 text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </section>
  );
}
