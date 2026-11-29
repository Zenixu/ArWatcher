/**
 * Converts an SRT subtitle payload into WebVTT, which browser <track> elements accept.
 *
 * @param input Raw subtitle text from an uploaded .srt or .vtt file.
 * @returns WebVTT text with comma timestamps normalized to dots.
 */
export function toWebVtt(input: string): string {
  const normalized = input.replace(/\r\n/g, '\n').trim();
  if (normalized.startsWith('WEBVTT')) return `${normalized}\n`;
  const withDots = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return `WEBVTT\n\n${withDots}\n`;
}
