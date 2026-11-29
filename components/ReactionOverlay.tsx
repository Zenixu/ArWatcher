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
    <div className="space-y-2">
      <div className="pointer-events-none relative h-12 overflow-hidden">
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

      {!disabled && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-2.5">
          <span className="px-1 text-xs font-medium text-slate-400">Reaksi:</span>
          {EMOJI_WHITELIST.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact(emoji)}
              className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-base transition hover:scale-105 hover:border-amber-400"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
