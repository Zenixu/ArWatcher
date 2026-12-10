'use client';
import { AnimatePresence, motion } from 'motion/react';
import type { AllowedEmoji } from '@/lib/shared/constants';

export type FloatingReaction = {
  id: string;
  emoji: AllowedEmoji;
  xOffset: number;
};

type FloatingReactionsProps = {
  items: FloatingReaction[];
};

/**
 * Emoji that drift up through the middle of the video instead of sitting above the
 * reaction bar, so reactions feel attached to the film everyone is watching.
 *
 * @param items Active reactions, already trimmed by the caller.
 * @returns Overlay layer; renders nothing when there are no reactions.
 */
export function FloatingReactions({ items }: FloatingReactionsProps) {
  if (items.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <AnimatePresence>
        {items.map((item) => (
          <motion.span
            key={item.id}
            initial={{ opacity: 0, y: 40, scale: 0.7 }}
            animate={{ opacity: 1, y: -140, scale: 1.25 }}
            exit={{ opacity: 0, y: -200, scale: 1.1 }}
            transition={{ duration: 2.4, ease: 'easeOut' }}
            style={{ left: `${item.xOffset}%`, bottom: '18%' }}
            className="absolute -translate-x-1/2 text-4xl drop-shadow-[0_4px_12px_rgb(0_0_0_/_45%)] select-none sm:text-5xl"
          >
            {item.emoji}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
