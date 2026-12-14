import { describe, expect, it } from 'vitest';
import {
  markAllStepsSeen,
  markStepSeen,
  nextUnseenStep,
  parseSeenStepIds,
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
});
