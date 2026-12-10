import {
  DRIFT_IGNORE_SEC,
  DRIFT_SEEK_SEC,
  YOUTUBE_SEEK_THRESHOLD_SEC,
} from '../shared/constants';

export type NtpSample = {
  rtt: number;
  offsetMs: number;
};

export type DriftCorrection = {
  driftSec: number;
  action: 'none' | 'rate' | 'seek';
  playbackRate: number;
};

/**
 * Computes a single NTP-style round-trip clock offset sample.
 *
 * @param t0 Client send timestamp in epoch ms.
 * @param serverTime Server timestamp in epoch ms.
 * @param t1 Client receive timestamp in epoch ms.
 * @returns Round-trip time and estimated clock offset (serverTime - clientMidpoint).
 */
export function computeNtpSample(t0: number, serverTime: number, t1: number): NtpSample {
  const rtt = Math.max(0, t1 - t0);
  const offsetMs = serverTime - (t0 + rtt / 2);
  return { rtt, offsetMs };
}

/**
 * Selects the clock offset from the sample with minimum RTT to minimize asymmetric network bias.
 *
 * @param samples Collected NTP ping-pong samples.
 * @returns Best clockOffsetMs, or 0 when no samples exist.
 */
export function pickBestClockOffset(samples: NtpSample[]): number {
  if (samples.length === 0) return 0;
  let best = samples[0];
  if (!best) return 0;
  for (let i = 1; i < samples.length; i += 1) {
    const candidate = samples[i];
    if (candidate && candidate.rtt < best.rtt) {
      best = candidate;
    }
  }
  return best.offsetMs;
}

/**
 * Extrapolates the expected playback position in seconds using server timestamp and clock offset.
 *
 * @param params Sync state snapshot and local clock parameters.
 * @returns Non-negative expected video position in seconds.
 */
export function computeExpectedPositionSec(params: {
  positionSec: number;
  serverTime: number;
  isPlaying: boolean;
  clockOffsetMs: number;
  clientNowMs: number;
}): number {
  const serverNow = params.clientNowMs + params.clockOffsetMs;
  const elapsedSec = params.isPlaying ? Math.max(0, (serverNow - params.serverTime) / 1000) : 0;
  return Math.max(0, params.positionSec + elapsedSec);
}

/**
 * Determines whether a guest player should ignore drift, adjust playbackRate, or force seek.
 *
 * @param currentTimeSec Guest player's current local playback position.
 * @param expectedPositionSec Host's expected playback position.
 * @param mediaType Player source type (YouTube supports 0.25 playbackRate increments).
 * @returns Drift magnitude and recommended corrective action.
 */
export function evaluateDriftCorrection(
  currentTimeSec: number,
  expectedPositionSec: number,
  mediaType: 'youtube' | 'mp4' | 'hls' = 'mp4',
): DriftCorrection {
  const driftSec = currentTimeSec - expectedPositionSec;
  const absDrift = Math.abs(driftSec);

  if (absDrift < DRIFT_IGNORE_SEC) {
    return { driftSec, action: 'none', playbackRate: 1 };
  }

  if (absDrift > DRIFT_SEEK_SEC) {
    return { driftSec, action: 'seek', playbackRate: 1 };
  }

  // Positive drift means guest is ahead -> slow down; negative -> speed up.
  if (mediaType === 'youtube') {
    const playbackRate = driftSec > 0 ? 0.75 : 1.25;
    return { driftSec, action: 'rate', playbackRate };
  }

  const adjustment = Math.min(0.15, Math.max(0.05, absDrift * 0.1));
  const playbackRate = driftSec > 0 ? Number((1 - adjustment).toFixed(2)) : Number((1 + adjustment).toFixed(2));
  return { driftSec, action: 'rate', playbackRate };
}

/** Minimum gap between automatic resync seeks, so a slow client does not seek on every tick. */
export const AUTO_SEEK_COOLDOWN_MS = 5_000;

/**
 * Decides whether an automatic resync seek may run now.
 *
 * Seeking restarts buffering, so a client that is already stalled would fall further
 * behind if it seeked on every sync tick.
 *
 * @param buffering True while the player is stalled.
 * @param msSinceLastSeek Milliseconds since the previous automatic seek.
 * @returns True when the seek is allowed.
 */
export function canAutoSeek(buffering: boolean, msSinceLastSeek: number): boolean {
  return !buffering && msSinceLastSeek >= AUTO_SEEK_COOLDOWN_MS;
}

/**
 * Detects whether a host player jumped via manual seek (used for YouTube polling where no native seek event exists).
 *
 * @param prevTimeSec Previously polled playback position.
 * @param actualTimeSec Current polled playback position.
 * @param elapsedSec Wall-clock time elapsed since previous poll.
 * @param isPlaying Whether playback was active during the poll interval.
 * @param thresholdSec Jump threshold above expected progression.
 * @returns True if a seek jump occurred.
 */
export function detectSeekJump(
  prevTimeSec: number,
  actualTimeSec: number,
  elapsedSec: number,
  isPlaying: boolean,
  thresholdSec = YOUTUBE_SEEK_THRESHOLD_SEC,
): boolean {
  const expectedTimeSec = isPlaying ? prevTimeSec + Math.max(0, elapsedSec) : prevTimeSec;
  return Math.abs(actualTimeSec - expectedTimeSec) > thresholdSec;
}
