import { describe, expect, it } from 'vitest';
import { formatPlaybackTime, formatTimestampSec } from '@/lib/format';

describe('formatTimestampSec', () => {
  it('keeps the bookmark export format padded to MM:SS', () => {
    expect(formatTimestampSec(5)).toBe('00:05');
    expect(formatTimestampSec(125)).toBe('02:05');
  });
});

describe('formatPlaybackTime', () => {
  it('formats minute and second positions with duration', () => {
    expect(formatPlaybackTime(741, 2425)).toBe('12:21 / 40:25');
  });

  it('formats short clips and omits unknown duration', () => {
    expect(formatPlaybackTime(12, 40)).toBe('0:12 / 0:40');
    expect(formatPlaybackTime(12, 0)).toBe('0:12');
  });

  it('adds an hour component only when needed', () => {
    expect(formatPlaybackTime(3723, 3723)).toBe('1:02:03 / 1:02:03');
  });
});
