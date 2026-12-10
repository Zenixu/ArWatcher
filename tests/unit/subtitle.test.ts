import { describe, expect, it } from 'vitest';
import { toWebVtt } from '@/lib/media/subtitle';

describe('lib/subtitle', () => {
  it('converts SRT timestamps to WebVTT', () => {
    const result = toWebVtt('1\n00:00:01,500 --> 00:00:03,000\nHalo dunia');
    expect(result.startsWith('WEBVTT\n\n')).toBe(true);
    expect(result).toContain('00:00:01.500 --> 00:00:03.000');
    expect(result).toContain('Halo dunia');
  });

  it('keeps an existing WebVTT payload valid', () => {
    const original = 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHalo';
    expect(toWebVtt(original)).toBe(`${original}\n`);
  });
});
