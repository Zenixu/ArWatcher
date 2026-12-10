import { describe, expect, it } from 'vitest';
import { ROOM_CODE_ALPHABET } from '@/lib/shared/constants';
import { generateRoomCode, isLocalSubtitleUrl, validateAndClassifyMediaUrl } from '@/lib/room/validation';

describe('lib/validation', () => {
  it('allows internal /demo/*.mp4 paths and classifies as mp4', () => {
    const result = validateAndClassifyMediaUrl('/demo/sample.mp4');
    expect(result).toEqual({
      ok: true,
      data: { mediaUrl: '/demo/sample.mp4', mediaType: 'mp4' },
    });
  });

  it('classifies YouTube, MP4, and HLS HTTPS URLs strictly on the server', () => {
    expect(validateAndClassifyMediaUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toMatchObject({
      ok: true,
      data: { mediaType: 'youtube' },
    });
    expect(validateAndClassifyMediaUrl('https://youtu.be/dQw4w9WgXcQ')).toMatchObject({
      ok: true,
      data: { mediaType: 'youtube' },
    });
    expect(validateAndClassifyMediaUrl('https://cdn.example.org/video.mp4')).toMatchObject({
      ok: true,
      data: { mediaType: 'mp4' },
    });
    expect(validateAndClassifyMediaUrl('https://cdn.example.org/live/stream.m3u8')).toMatchObject({
      ok: true,
      data: { mediaType: 'hls' },
    });
  });

  it('rejects unsafe schemes, path traversal, and private/loopback SSRF targets', () => {
    expect(validateAndClassifyMediaUrl('javascript:alert(1)').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('data:text/html,<script>').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('/demo/../secret.mp4').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('http://example.com/video.mp4').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('https://127.0.0.1/video.mp4').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('https://192.168.1.10/video.mp4').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('https://localhost/video.mp4').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('https://youtube.com/channel/abc').ok).toBe(false);
    expect(validateAndClassifyMediaUrl('https://example.com/page.html').ok).toBe(false);
  });

  it('allows locally uploaded media paths and classifies as mp4', () => {
    const result = validateAndClassifyMediaUrl('/api/media/123e4567-e89b-12d3-a456-426614174000.mp4');
    expect(result).toEqual({
      ok: true,
      data: {
        mediaUrl: '/api/media/123e4567-e89b-12d3-a456-426614174000.mp4',
        mediaType: 'mp4',
      },
    });
    expect(
      validateAndClassifyMediaUrl('/api/media/123e4567-e89b-12d3-a456-426614174000.webm').ok,
    ).toBe(true);
  });

  it('rejects subtitle files as room media and accepts them as subtitles', () => {
    const subtitle = '/api/media/123e4567-e89b-12d3-a456-426614174000.vtt';
    expect(validateAndClassifyMediaUrl(subtitle).ok).toBe(false);
    expect(isLocalSubtitleUrl(subtitle)).toBe(true);
    expect(isLocalSubtitleUrl('/api/media/123e4567-e89b-12d3-a456-426614174000.mp4')).toBe(false);
    expect(isLocalSubtitleUrl('/etc/passwd')).toBe(false);
  });

  it('generates room codes strictly within the ambiguity-free alphabet', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateRoomCode();
      expect(code).toHaveLength(6);
      expect(code).not.toMatch(/[0O1I]/);
      for (const ch of code) {
        expect(ROOM_CODE_ALPHABET.includes(ch)).toBe(true);
      }
    }
  });
});
