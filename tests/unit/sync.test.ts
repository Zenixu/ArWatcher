import { describe, expect, it } from 'vitest';
import {
  canAutoSeek,
  computeExpectedPositionSec,
  computeNtpSample,
  detectSeekJump,
  evaluateDriftCorrection,
  pickBestClockOffset,
} from '@/lib/room/sync';

describe('lib/sync', () => {
  it('computes NTP clock offset accounting for half RTT', () => {
    // Client sent at 1000, received at 1100 (RTT=100ms, midpoint=1050), server clock +200ms -> 1250
    const sample = computeNtpSample(1000, 1250, 1100);
    expect(sample.rtt).toBe(100);
    expect(sample.offsetMs).toBe(200);
  });

  it('picks the clock offset from the sample with minimum RTT', () => {
    const best = pickBestClockOffset([
      { rtt: 180, offsetMs: 260 },
      { rtt: 24, offsetMs: 195 },
      { rtt: 95, offsetMs: 220 },
    ]);
    expect(best).toBe(195);
    expect(pickBestClockOffset([])).toBe(0);
  });

  it('extrapolates expected position only while playing', () => {
    const playingPos = computeExpectedPositionSec({
      positionSec: 12,
      serverTime: 10_000,
      isPlaying: true,
      clockOffsetMs: 500,
      clientNowMs: 11_500, // serverNow = 12_000 -> elapsed = 2s
    });
    expect(playingPos).toBeCloseTo(14, 5);

    const pausedPos = computeExpectedPositionSec({
      positionSec: 12,
      serverTime: 10_000,
      isPlaying: false,
      clockOffsetMs: 500,
      clientNowMs: 15_000,
    });
    expect(pausedPos).toBe(12);
  });

  it('evaluates drift thresholds accurately for mp4 and youtube', () => {
    expect(evaluateDriftCorrection(10.2, 10.0, 'mp4').action).toBe('none');

    const behindMp4 = evaluateDriftCorrection(9.0, 10.0, 'mp4');
    expect(behindMp4.action).toBe('rate');
    expect(behindMp4.playbackRate).toBeGreaterThan(1);

    const aheadYt = evaluateDriftCorrection(11.0, 10.0, 'youtube');
    expect(aheadYt.action).toBe('rate');
    expect(aheadYt.playbackRate).toBe(0.75);

    const largeDrift = evaluateDriftCorrection(5.0, 10.0, 'mp4');
    expect(largeDrift.action).toBe('seek');
    expect(largeDrift.playbackRate).toBe(1);
  });

  it('detects manual seek jumps during YouTube polling', () => {
    expect(detectSeekJump(10.0, 10.5, 0.5, true)).toBe(false);
    expect(detectSeekJump(10.0, 22.0, 0.5, true)).toBe(true);
    expect(detectSeekJump(10.0, 14.0, 0.5, false)).toBe(true);
  });
});

describe('canAutoSeek', () => {
  it('blocks seeks while the player is stalled or inside the cooldown', () => {
    expect(canAutoSeek(true, 10_000)).toBe(false);
    expect(canAutoSeek(false, 1_000)).toBe(false);
    expect(canAutoSeek(false, 5_000)).toBe(true);
  });
});
