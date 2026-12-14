import { describe, expect, it } from 'vitest';
import {
  computeTutorialPlacement,
  markAllStepsSeen,
  markStepSeen,
  nextUnseenStep,
  parseSeenStepIds,
  tutorialCardWidth,
  tutorialStepsForRole,
  tutorialStorageKey,
  welcomeStorageKey,
} from '@/lib/tutorial/room-tutorial';

describe('tutorialStepsForRole', () => {
  it('gives the host seven hints in order', () => {
    const steps = tutorialStepsForRole('host');
    expect(steps.map((step) => step.target)).toEqual([
      'code',
      'controls',
      'media',
      'moment',
      'chat',
      'queue',
      'leave',
    ]);
  });

  it('gives the guest five hints starting with following the host', () => {
    const steps = tutorialStepsForRole('guest');
    expect(steps).toHaveLength(5);
    expect(steps[0]?.target).toBe('controls');
    expect(steps[0]?.body).toContain('bukan error');
  });

  it('uses unique step ids across roles', () => {
    const ids = [...tutorialStepsForRole('host'), ...tutorialStepsForRole('guest')].map(
      (step) => step.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('seen markers', () => {
  it('returns hints one at a time in order', () => {
    const steps = tutorialStepsForRole('guest');
    let seen: string[] = [];
    const shown: string[] = [];
    for (;;) {
      const next = nextUnseenStep(steps, seen);
      if (!next) break;
      shown.push(next.id);
      seen = markStepSeen(seen, next.id);
    }
    expect(shown).toEqual(steps.map((step) => step.id));
  });

  it('does not duplicate a marker', () => {
    expect(markStepSeen(['a'], 'a')).toEqual(['a']);
  });

  it('skip-all marks every hint of the role', () => {
    const steps = tutorialStepsForRole('host');
    const seen = markAllStepsSeen(steps, ['guest-chat']);
    expect(nextUnseenStep(steps, seen)).toBeNull();
    expect(seen).toContain('guest-chat');
  });

  it('session-skipped hints are not consumed permanently', () => {
    const steps = tutorialStepsForRole('host');
    // Target not found this visit: hint is skipped for the session only...
    const skipped = [steps[0]!.id];
    expect(nextUnseenStep(steps, [], skipped)?.id).toBe(steps[1]!.id);
    // ...and on the next visit (no session skips, nothing persisted as
    // seen) the same hint is offered again instead of being lost forever.
    expect(nextUnseenStep(steps, [])?.id).toBe(steps[0]!.id);
  });

  it('all hints session-skipped ends the visit but not the tutorial', () => {
    const steps = tutorialStepsForRole('guest');
    const skipped = steps.map((step) => step.id);
    expect(nextUnseenStep(steps, [], skipped)).toBeNull();
    expect(nextUnseenStep(steps, [])?.id).toBe(steps[0]!.id);
  });

  it('parses stored markers tolerantly', () => {
    expect(parseSeenStepIds(null)).toEqual([]);
    expect(parseSeenStepIds('bukan json')).toEqual([]);
    expect(parseSeenStepIds('{"a":1}')).toEqual([]);
    expect(parseSeenStepIds('["host-code", 3, "host-chat"]')).toEqual([
      'host-code',
      'host-chat',
    ]);
  });
});

describe('storage keys', () => {
  it('separates markers per user', () => {
    expect(tutorialStorageKey('user-1')).not.toBe(tutorialStorageKey('user-2'));
    expect(welcomeStorageKey('user-1')).not.toBe(tutorialStorageKey('user-1'));
  });

  it('falls back to a shared key without a user id', () => {
    expect(tutorialStorageKey(null)).toContain('umum');
    expect(tutorialStorageKey('  ')).toContain('umum');
  });

  it('uses v2 keys so poisoned v1 markers are left behind', () => {
    expect(tutorialStorageKey('user-1')).toBe('arwatcher:tutorial:v2:user-1');
    expect(welcomeStorageKey('user-1')).toBe('arwatcher:welcome:v2:user-1');
  });
});

describe('computeTutorialPlacement', () => {
  const cardHeight = 240;

  it('fits the card inside a 320px phone viewport below the target', () => {
    const placement = computeTutorialPlacement({
      target: { left: 16, top: 64, width: 120, height: 44 },
      cardHeight,
      viewportWidth: 320,
      viewportHeight: 640,
    });
    expect(placement.cardWidth).toBe(296);
    expect(placement.side).toBe('below');
    expect(placement.cardLeft).toBeGreaterThanOrEqual(12);
    expect(placement.cardLeft + placement.cardWidth).toBeLessThanOrEqual(320 - 12);
    expect(placement.cardTop + cardHeight).toBeLessThanOrEqual(640 - 12);
  });

  it('places the card above a bottom mobile nav target without covering it', () => {
    // Chat tab in the bottom nav of a 390x844 phone.
    const target = { left: 300, top: 780, width: 72, height: 56 };
    const placement = computeTutorialPlacement({
      target,
      cardHeight,
      viewportWidth: 390,
      viewportHeight: 844,
    });
    expect(placement.side).toBe('above');
    // Card bottom stays above the ring around the target.
    expect(placement.cardTop + cardHeight).toBeLessThanOrEqual(target.top - 6 - 12);
    expect(placement.cardLeft + placement.cardWidth).toBeLessThanOrEqual(390 - 12);
  });

  it('handles the large video player target on tablet and desktop', () => {
    const viewports: Array<[number, number]> = [
      [768, 1024],
      [1280, 800],
      [1920, 1080],
    ];
    for (const [viewportWidth, viewportHeight] of viewports) {
      const placement = computeTutorialPlacement({
        target: { left: 24, top: 120, width: viewportWidth - 380, height: 360 },
        cardHeight,
        viewportWidth,
        viewportHeight,
      });
      expect(placement.cardWidth).toBe(340);
      expect(placement.cardLeft).toBeGreaterThanOrEqual(12);
      expect(placement.cardLeft + placement.cardWidth).toBeLessThanOrEqual(viewportWidth - 12);
      expect(placement.cardTop).toBeGreaterThanOrEqual(12);
      expect(placement.cardTop + cardHeight).toBeLessThanOrEqual(viewportHeight - 12);
    }
  });

  it('clamps inside a short landscape phone viewport', () => {
    const placement = computeTutorialPlacement({
      target: { left: 600, top: 300, width: 90, height: 44 },
      cardHeight,
      viewportWidth: 740,
      viewportHeight: 360,
    });
    expect(placement.cardTop).toBeGreaterThanOrEqual(12);
    expect(placement.cardTop).toBeLessThanOrEqual(360 - cardHeight - 12);
    expect(placement.cardLeft + placement.cardWidth).toBeLessThanOrEqual(740 - 12);
  });

  it('never returns a negative or overflowing width', () => {
    expect(tutorialCardWidth(320)).toBe(296);
    expect(tutorialCardWidth(430)).toBe(340);
    expect(tutorialCardWidth(1920)).toBe(340);
  });
});
