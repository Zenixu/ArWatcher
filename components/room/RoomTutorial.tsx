'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  markAllStepsSeen,
  markStepSeen,
  nextUnseenStep,
  parseSeenStepIds,
  tutorialStepsForRole,
  tutorialStorageKey,
  type TutorialRole,
  type TutorialStep,
} from '@/lib/tutorial/room-tutorial';

type RoomTutorialProps = {
  role: TutorialRole;
  userId: string;
  /** True while another dialog/panel is open; hints wait instead of stacking. */
  blocked: boolean;
};

type Phase = 'waiting' | 'showing' | 'done';

const FIRST_HINT_DELAY_MS = 900;
const BETWEEN_HINTS_DELAY_MS = 700;
const TARGET_RETRY_MS = 400;
const TARGET_MAX_RETRIES = 5;
const CARD_WIDTH = 340;
const CARD_ESTIMATED_HEIGHT = 210;

/** First visible element carrying the given data-tour token, if any. */
function findVisibleTarget(target: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(`[data-tour~="${target}"]`);
  for (const candidate of candidates) {
    const rect = candidate.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && candidate.getClientRects().length > 0) {
      return candidate;
    }
  }
  return null;
}

/**
 * Coach-mark tutorial inside the room. Hints appear slowly, one at a time,
 * each pointing at the real button it explains, and each hint is shown only
 * once per user (localStorage). Host and guest get different hint sets.
 * A hint whose target is not in the DOM is skipped safely instead of
 * getting stuck, and hints pause while another dialog is open.
 */
export function RoomTutorial({ role, userId, blocked }: RoomTutorialProps) {
  const steps = tutorialStepsForRole(role);
  const storageKey = tutorialStorageKey(userId);
  const [phase, setPhase] = useState<Phase>('waiting');
  const [current, setCurrent] = useState<TutorialStep | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const seenRef = useRef<string[]>([]);
  const timersRef = useRef<number[]>([]);
  const acknowledgeRef = useRef<HTMLButtonElement | null>(null);
  const blockedRef = useRef(blocked);
  const showNextRef = useRef<(attempt: number) => void>(() => undefined);

  useEffect(() => {
    blockedRef.current = blocked;
  }, [blocked]);

  const persist = useCallback(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(seenRef.current));
    } catch {
      // Private mode / storage full: hints simply reappear next visit.
    }
  }, [storageKey]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  }, []);

  const showNext = useCallback(
    (attempt: number) => {
      if (blockedRef.current) {
        later(() => showNextRef.current(attempt), TARGET_RETRY_MS);
        return;
      }
      const step = nextUnseenStep(steps, seenRef.current);
      if (!step) {
        setCurrent(null);
        setRect(null);
        setPhase('done');
        return;
      }
      const target = findVisibleTarget(step.target);
      if (!target) {
        if (attempt < TARGET_MAX_RETRIES) {
          later(() => showNextRef.current(attempt + 1), TARGET_RETRY_MS);
          return;
        }
        // Target never appeared (panel closed, layout variant): skip safely.
        seenRef.current = markStepSeen(seenRef.current, step.id);
        persist();
        later(() => showNextRef.current(0), BETWEEN_HINTS_DELAY_MS);
        return;
      }
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const targetRect = target.getBoundingClientRect();
      const offscreen =
        targetRect.bottom < 0 ||
        targetRect.top > window.innerHeight ||
        targetRect.right < 0 ||
        targetRect.left > window.innerWidth;
      if (offscreen) {
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }
      later(
        () => {
          if (blockedRef.current) {
            later(() => showNextRef.current(0), TARGET_RETRY_MS);
            return;
          }
          const fresh = findVisibleTarget(step.target);
          if (!fresh) {
            later(() => showNextRef.current(attempt + 1), TARGET_RETRY_MS);
            return;
          }
          setCurrent(step);
          setRect(fresh.getBoundingClientRect());
          setPhase('showing');
        },
        offscreen && !reduceMotion ? 400 : 0,
      );
    },
    [later, persist, steps],
  );

  useEffect(() => {
    showNextRef.current = showNext;
  }, [showNext]);

  // Load seen markers and schedule the first hint once the room UI settles.
  // Replay works by remounting this component (key change in RoomClient).
  useEffect(() => {
    seenRef.current = parseSeenStepIds(window.localStorage.getItem(storageKey));
    later(() => showNextRef.current(0), FIRST_HINT_DELAY_MS);
    return clearTimers;
  }, [storageKey, later, clearTimers]);

  // Keep the ring glued to the target while scrolling/resizing.
  useEffect(() => {
    if (phase !== 'showing' || !current) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = findVisibleTarget(current.target);
        if (target) setRect(target.getBoundingClientRect());
      });
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, { capture: true });
    };
  }, [phase, current]);

  // Focus the acknowledge button so keyboard users land on the hint.
  useEffect(() => {
    if (phase === 'showing') acknowledgeRef.current?.focus();
  }, [phase, current]);

  const acknowledge = useCallback(() => {
    if (!current) return;
    seenRef.current = markStepSeen(seenRef.current, current.id);
    persist();
    setCurrent(null);
    setRect(null);
    setPhase('waiting');
    later(() => showNext(0), BETWEEN_HINTS_DELAY_MS);
  }, [current, later, persist, showNext]);

  const skipAll = useCallback(() => {
    seenRef.current = markAllStepsSeen(steps, seenRef.current);
    persist();
    clearTimers();
    setCurrent(null);
    setRect(null);
    setPhase('done');
  }, [clearTimers, persist, steps]);

  useEffect(() => {
    if (phase !== 'showing') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') skipAll();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, skipAll]);

  if (phase !== 'showing' || !current || !rect) return null;

  const stepIndex = steps.findIndex((step) => step.id === current.id);
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const cardWidth = Math.min(CARD_WIDTH, viewportWidth - 24);
  const cardLeft = Math.min(
    Math.max(12, rect.left),
    Math.max(12, viewportWidth - cardWidth - 12),
  );
  const fitsBelow = rect.bottom + 12 + CARD_ESTIMATED_HEIGHT <= viewportHeight - 12;
  const cardTop = fitsBelow
    ? rect.bottom + 12
    : Math.max(12, rect.top - CARD_ESTIMATED_HEIGHT - 12);

  return (
    <div className="fixed inset-0 z-[80]" role="presentation">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed rounded-[14px] border-2 border-[#E5322D] motion-safe:transition-all motion-safe:duration-200"
        style={{
          left: rect.left - 6,
          top: rect.top - 6,
          width: rect.width + 12,
          height: rect.height + 12,
          boxShadow: '0 0 0 9999px rgba(4, 8, 18, 0.72)',
        }}
      />
      <section
        role="dialog"
        aria-modal="false"
        aria-label={`Tutorial: ${current.title}`}
        className="fixed rounded-2xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4 shadow-2xl"
        style={{ left: cardLeft, top: cardTop, width: cardWidth }}
      >
        <p className="text-[11px] font-bold tracking-[0.08em] text-[#E5322D] uppercase">
          Petunjuk {stepIndex + 1} dari {steps.length} · {role === 'host' ? 'Host' : 'Tamu'}
        </p>
        <h2 className="mt-1 text-base font-extrabold text-[var(--text-primary)]">
          {current.title}
        </h2>
        <p aria-live="polite" className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
          {current.body}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={skipAll}
            className="min-h-11 px-2 text-sm font-semibold text-[var(--text-muted)] underline-offset-4 hover:underline"
          >
            Lewati semua
          </button>
          <button
            ref={acknowledgeRef}
            type="button"
            onClick={acknowledge}
            className="btn-base btn-primary min-h-11 px-5"
          >
            Mengerti
          </button>
        </div>
      </section>
    </div>
  );
}
