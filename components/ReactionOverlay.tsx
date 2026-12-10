'use client';

import { EMOJI_WHITELIST, type AllowedEmoji } from '@/lib/constants';

type ReactionOverlayProps = {
  disabled: boolean;
  onReact: (emoji: AllowedEmoji) => void;
};

/** Emoji picker under the stage; the floating copy is rendered inside the video. */
export function ReactionOverlay({ disabled, onReact }: ReactionOverlayProps) {
  return (
    <div className="relative">
      {!disabled && (
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--line-glass)] bg-[var(--glass)] p-1.5 backdrop-blur-xl">
          <span className="hidden px-2 text-xs font-medium text-muted sm:inline">Reaksi</span>
          {EMOJI_WHITELIST.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact(emoji)}
              aria-label={`Kirim reaksi ${emoji}`}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-subtle)] bg-[rgb(2_6_23_/_60%)] text-lg transition-colors hover:border-[var(--moment)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sync"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
