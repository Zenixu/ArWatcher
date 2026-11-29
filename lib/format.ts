/**
 * Formats a duration in seconds as MM:SS for bookmark exports and UI display.
 *
 * @param seconds Position in seconds.
 * @returns Formatted timestamp string.
 */
export function formatTimestampSec(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
