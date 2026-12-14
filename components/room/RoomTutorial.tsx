'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  computeTutorialPlacement,
  markAllStepsSeen,
  markStepSeen,
  nextUnseenStep,
  parseSeenStepIds,
  tutorialStepsForRole,
  tutorialStorageKey,
  TUTORIAL_RING_PADDING,
  type TutorialRole,
  type TutorialStep,
} from '@/lib/tutorial/room-tutorial';

type RoomTutorialProps = {
  role: TutorialRole;
  userId: string;
  /** True while another dialog/panel is open; hints wait instead of stacking. */
  blocked: boolean;
};

type Phase = 'waiting' | 'showing' | 'leaving' | 'done';

const FIRST_HINT_DELAY_MS = 900;
const BETWEEN_HINTS_DELAY_MS = 700;
const LEAVE_ANIMATION_MS = 170;
const TARGET_RETRY_MS = 400;
const TARGET_MAX_RETRIES = 5;
/** Frames a shown target may vanish (panel closed) before the hint is skipped. */
const TARGET_MISSING_MAX_FRAMES = 30;
/** How often the watchdog re-checks a waiting tutorial that never fired. */
const WATCHDOG_INTERVAL_MS = 1500;
/** Minimum quiet time before the watchdog may retry showing a hint. */
const WATCHDOG_QUIET_MS = 2500;
const DIM_COLOR = 'rgba(4, 8, 18, 0.72)';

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

/** OS setting or the app's own reduce-motion preference. */
function prefersReducedMotion(): boolean {
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.reduceMotion === 'true'
  );
}

/**
 * Coach-mark tutorial inside the room. Hints appear slowly, one at a time,
 * each pointing at the real button it explains, and each hint is shown only
 * once per user (localStorage). Host and guest get different hint sets.
 * A hint whose target is not in the DOM is skipped safely instead of
 * getting stuck, and hints pause while another dialog is open.
 *
 * Positioning is written straight to the DOM from a single
 * requestAnimationFrame loop (one layout read of the cached target plus the
 * measured card height per frame, writes only when values change), so the
 * ring and card stay glued to the target through scroll, resize, and
 * rotation without React re-rendering every frame. The dim layer is four
 * fixed panels around the cutout instead of a giant box-shadow, which
 * repaints far less on small phones. The overlay never blocks clicks;
 * only the card itself is interactive.
 */
export function RoomTutorial({ role, userId, blocked }: RoomTutorialProps) {
  const steps = tutorialStepsForRole(role);
  const storageKey = tutorialStorageKey(userId);
  const [phase, setPhase] = useState<Phase>('waiting');
  const [current, setCurrent] = useState<TutorialStep | null>(null);
  const seenRef = useRef<string[]>([]);
  // Hints skipped only for this visit (target not found). Never persisted:
  // a hint that never appeared must be retried on the next visit instead of
  // being marked seen forever.
  const skippedRef = useRef<string[]>([]);
  const phaseRef = useRef<Phase>('waiting');
  const lastAttemptRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const acknowledgeRef = useRef<HTMLButtonElement | null>(null);
  const blockedRef = useRef(blocked);
  const showNextRef = useRef<(attempt: number) => void>(() => undefined);
  const targetRef = useRef<HTMLElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dimTopRef = useRef<HTMLDivElement | null>(null);
  const dimBottomRef = useRef<HTMLDivElement | null>(null);
  const dimLeftRef = useRef<HTMLDivElement | null>(null);
  const dimRightRef = useRef<HTMLDivElement | null>(null);
  const cardWrapRef = useRef<HTMLDivElement | null>(null);
  const lastWrittenRef = useRef('');
  const missingFramesRef = useRef(0);

  useEffect(() => {
    blockedRef.current = blocked;
  }, [blocked]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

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
      lastAttemptRef.current = Date.now();
      if (blockedRef.current) {
        later(() => showNextRef.current(attempt), TARGET_RETRY_MS);
        return;
      }
      const step = nextUnseenStep(steps, seenRef.current, skippedRef.current);
      if (!step) {
        setCurrent(null);
        targetRef.current = null;
        setPhase('done');
        return;
      }
      const target = findVisibleTarget(step.target);
      if (!target) {
        if (attempt < TARGET_MAX_RETRIES) {
          later(() => showNextRef.current(attempt + 1), TARGET_RETRY_MS);
          return;
        }
        // Target never appeared (panel closed, layout variant): skip for
        // this visit only. Do NOT persist a seen marker for a hint that
        // never appeared, or the tutorial silently dies for this user.
        skippedRef.current = markStepSeen(skippedRef.current, step.id);
        later(() => showNextRef.current(0), BETWEEN_HINTS_DELAY_MS);
        return;
      }
      const reduceMotion = prefersReducedMotion();
      const targetRect = target.getBoundingClientRect();
      const fullyVisible =
        targetRect.top >= 8 &&
        targetRect.bottom <= window.innerHeight - 8 &&
        targetRect.left >= 0 &&
        targetRect.right <= window.innerWidth;
      if (!fullyVisible) {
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
          targetRef.current = fresh;
          missingFramesRef.current = 0;
          lastWrittenRef.current = '';
          setCurrent(step);
          setPhase('showing');
        },
        !fullyVisible && !reduceMotion ? 400 : 0,
      );
    },
    [later, steps],
  );

  useEffect(() => {
    showNextRef.current = showNext;
  }, [showNext]);

  // Watchdog: the first hint depends on a single timer. If that timer was
  // cleared (remount race), the room was blocked for a long time, or the
  // target only appeared late, a waiting tutorial re-checks periodically
  // instead of silently never showing.
  useEffect(() => {
    const watchdog = window.setInterval(() => {
      if (phaseRef.current !== 'waiting') return;
      if (Date.now() - lastAttemptRef.current < WATCHDOG_QUIET_MS) return;
      showNextRef.current(0);
    }, WATCHDOG_INTERVAL_MS);
    return () => window.clearInterval(watchdog);
  }, []);

  // Load seen markers and schedule the first hint once the room UI settles.
  // Replay works by remounting this component (key change in RoomClient).
  useEffect(() => {
    seenRef.current = parseSeenStepIds(window.localStorage.getItem(storageKey));
    later(() => showNextRef.current(0), FIRST_HINT_DELAY_MS);
    return clearTimers;
  }, [storageKey, later, clearTimers]);

  const advanceAfterCurrent = useCallback(() => {
    setCurrent(null);
    targetRef.current = null;
    setPhase('waiting');
    later(() => showNext(0), BETWEEN_HINTS_DELAY_MS);
  }, [later, showNext]);

  /**
   * One positioning pass: read layout once, then write ring, dim panels,
   * and card position directly to the DOM. Returns false when the target
   * has vanished so the caller can count missing frames.
   */
  const placeOverlay = useCallback((): boolean => {
    const target = targetRef.current;
    const ring = ringRef.current;
    const cardWrap = cardWrapRef.current;
    if (!target || !ring || !cardWrap || !target.isConnected) return false;

    const rect = target.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const cardHeight = cardWrap.offsetHeight;
    const placement = computeTutorialPlacement({
      target: rect,
      cardHeight,
      viewportWidth,
      viewportHeight,
    });

    const ringLeft = rect.left - TUTORIAL_RING_PADDING;
    const ringTop = rect.top - TUTORIAL_RING_PADDING;
    const ringWidth = rect.width + TUTORIAL_RING_PADDING * 2;
    const ringHeight = rect.height + TUTORIAL_RING_PADDING * 2;
    const signature = [
      ringLeft,
      ringTop,
      ringWidth,
      ringHeight,
      placement.cardLeft,
      placement.cardTop,
      placement.cardWidth,
      viewportWidth,
      viewportHeight,
    ]
      .map((value) => Math.round(value * 2) / 2)
      .join('|');
    if (signature === lastWrittenRef.current) return true;
    lastWrittenRef.current = signature;

    ring.style.transform = `translate3d(${ringLeft}px, ${ringTop}px, 0)`;
    ring.style.width = `${ringWidth}px`;
    ring.style.height = `${ringHeight}px`;

    const ringRight = ringLeft + ringWidth;
    const ringBottom = ringTop + ringHeight;
    const dims: Array<[HTMLDivElement | null, string, string, string, string]> = [
      // [element, left, top, width, height]
      [dimTopRef.current, '0px', '0px', `${viewportWidth}px`, `${Math.max(0, ringTop)}px`],
      [
        dimBottomRef.current,
        '0px',
        `${ringBottom}px`,
        `${viewportWidth}px`,
        `${Math.max(0, viewportHeight - ringBottom)}px`,
      ],
      [
        dimLeftRef.current,
        '0px',
        `${ringTop}px`,
        `${Math.max(0, ringLeft)}px`,
        `${ringHeight}px`,
      ],
      [
        dimRightRef.current,
        `${ringRight}px`,
        `${ringTop}px`,
        `${Math.max(0, viewportWidth - ringRight)}px`,
        `${ringHeight}px`,
      ],
    ];
    for (const [element, left, top, width, height] of dims) {
      if (!element) continue;
      element.style.left = left;
      element.style.top = top;
      element.style.width = width;
      element.style.height = height;
    }

    cardWrap.style.width = `${placement.cardWidth}px`;
    cardWrap.style.transform = `translate3d(${placement.cardLeft}px, ${placement.cardTop}px, 0)`;
    return true;
  }, []);

  // Position before first paint so the card never flashes at the origin.
  useLayoutEffect(() => {
    if (phase === 'showing') placeOverlay();
  }, [phase, current, placeOverlay]);

  // Keep ring and card glued to the target through scroll/resize/rotation.
  useEffect(() => {
    if (phase !== 'showing' || !current) return;
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (placeOverlay()) {
        missingFramesRef.current = 0;
        return;
      }
      // Target vanished mid-hint (panel closed): skip this hint safely.
      missingFramesRef.current += 1;
      if (missingFramesRef.current > TARGET_MISSING_MAX_FRAMES) {
        cancelAnimationFrame(frame);
        // Vanished before being acknowledged: skip this visit only, do not
        // persist seen for a hint the user may not have read.
        skippedRef.current = markStepSeen(skippedRef.current, current.id);
        advanceAfterCurrent();
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, current, placeOverlay, advanceAfterCurrent]);

  // Focus the acknowledge button so keyboard users land on the hint,
  // without the browser scrolling the page to it.
  useEffect(() => {
    if (phase === 'showing') acknowledgeRef.current?.focus({ preventScroll: true });
  }, [phase, current]);

  const acknowledge = useCallback(() => {
    if (!current || phase !== 'showing') return;
    seenRef.current = markStepSeen(seenRef.current, current.id);
    persist();
    if (prefersReducedMotion()) {
      advanceAfterCurrent();
      return;
    }
    setPhase('leaving');
    later(advanceAfterCurrent, LEAVE_ANIMATION_MS);
  }, [advanceAfterCurrent, current, later, persist, phase]);

  const skipAll = useCallback(() => {
    seenRef.current = markAllStepsSeen(steps, seenRef.current);
    persist();
    clearTimers();
    setCurrent(null);
    targetRef.current = null;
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

  if ((phase !== 'showing' && phase !== 'leaving') || !current) return null;

  const stepIndex = steps.findIndex((step) => step.id === current.id);
  const dimClassName = 'pointer-events-none fixed left-0 top-0';
  const dimStyle = { backgroundColor: DIM_COLOR } as const;

  return (
    <div className="pointer-events-none fixed inset-0 z-[80]" role="presentation">
      <div ref={dimTopRef} aria-hidden="true" className={dimClassName} style={dimStyle} />
      <div ref={dimBottomRef} aria-hidden="true" className={dimClassName} style={dimStyle} />
      <div ref={dimLeftRef} aria-hidden="true" className={dimClassName} style={dimStyle} />
      <div ref={dimRightRef} aria-hidden="true" className={dimClassName} style={dimStyle} />
      <div
        ref={ringRef}
        aria-hidden="true"
        className="tutorial-ring-in pointer-events-none fixed left-0 top-0 rounded-[14px] border-2 border-[#E5322D] will-change-transform"
      />
      <div ref={cardWrapRef} className="pointer-events-auto fixed left-0 top-0 will-change-transform">
        <section
          key={current.id}
          role="dialog"
          aria-modal="false"
          aria-label={`Tutorial: ${current.title}`}
          className={`max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4 shadow-2xl ${
            phase === 'leaving' ? 'tutorial-card-out' : 'tutorial-card-in'
          }`}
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
    </div>
  );
}
