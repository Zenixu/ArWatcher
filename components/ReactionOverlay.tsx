'use client';

import { AnimatePresence, motion } from 'motion/react';
import { EMOJI_WHITELIST, type AllowedEmoji } from '@/lib/constants';

export type FloatingReaction = {
  id: string;
  emoji: AllowedEmoji;
  xOffset: number;
};

type ReactionOverlayProps = {
  reactions: FloatingReaction[];
  disabled: boolean;
  onReact: (emoji: AllowedEmoji) => void;
};

export function ReactionOverlay({ reactions, disabled, onReact }: ReactionOverlayProps) {
  return (
    <div className="relative">
      {reactions.length > 0 && (
        // Floats above the reaction bar so a new emoji never shifts the layout.
        <div className="pointer-events-none absolute inset-x-0 bottom-full z-20 h-24 overflow-hidden">
          <AnimatePresence>
            {reactions.map((item) => (
              <motion.span
                key={item.id}
                initial={{ opacity: 0, y: 24, scale: 0.8 }}
                animate={{ opacity: 1, y: -12, scale: 1.15 }}
                exit={{ opacity: 0, y: -36 }}
                transition={{ duration: 0.3 }}
                style={{ left: `${item.xOffset}%` }}
                className="absolute bottom-0 text-2xl select-none"
              >
                {item.emoji}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      )}

      {!disabled && (
        <div className="flex flex-wrap items-center gap-2 rounded-[16px] border border-[var(--line-glass)] bg-[var(--glass)] p-2 backdrop-blur-xl">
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
