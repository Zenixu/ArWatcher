/**
 * Converts seconds to a compact clock string such as `12:21` or `1:02:03`.
 *
 * @param seconds Non-negative playback position.
 * @returns Clock text with hours only when needed.
 */
function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const padded = `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return hours > 0 ? `${hours}:${padded}` : `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function formatTimestampSec(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Formats a seek target for the guest notice, including duration when known.
 *
 * @param positionSec Target playback position in seconds.
 * @param durationSec Media duration in seconds, or 0 before metadata loads.
 * @returns Text such as `12:21 / 40:25`.
 */
export function formatPlaybackTime(positionSec: number, durationSec = 0): string {
  const position = formatClock(positionSec);
  if (!Number.isFinite(durationSec) || durationSec <= 0) return position;
  return `${position} / ${formatClock(durationSec)}`;
}
