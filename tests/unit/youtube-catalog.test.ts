import { describe, expect, it } from 'vitest';
import {
  buildYouTubeWatchUrl,
  extractYouTubeVideoId,
  filterYouTubeCatalog,
  YOUTUBE_CATALOG,
  youTubeThumbnailUrl,
} from '@/lib/media/youtube-catalog';

describe('youtube catalog helpers', () => {
  it('builds a watch URL only for valid 11-character ids', () => {
    expect(buildYouTubeWatchUrl('aqz-KE-bpKQ')).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(buildYouTubeWatchUrl('short')).toBeNull();
    expect(buildYouTubeWatchUrl('has space!!')).toBeNull();
  });

  it('filters by title or channel, case-insensitively', () => {
    expect(filterYouTubeCatalog('SINTEL').map((item) => item.title)).toEqual(['Sintel']);
    expect(filterYouTubeCatalog('blender')).toHaveLength(YOUTUBE_CATALOG.length);
    expect(filterYouTubeCatalog('')).toHaveLength(YOUTUBE_CATALOG.length);
    expect(filterYouTubeCatalog('tidak-ada')).toHaveLength(0);
  });

  it('points thumbnails at the video id', () => {
    expect(youTubeThumbnailUrl('aqz-KE-bpKQ')).toBe(
      'https://i.ytimg.com/vi/aqz-KE-bpKQ/mqdefault.jpg',
    );
  });

  it('extracts the video id from every accepted YouTube URL form', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=aqz-KE-bpKQ')).toBe('aqz-KE-bpKQ');
    expect(extractYouTubeVideoId('https://youtu.be/aqz-KE-bpKQ?t=42')).toBe('aqz-KE-bpKQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/aqz-KE-bpKQ')).toBe('aqz-KE-bpKQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/aqz-KE-bpKQ')).toBe('aqz-KE-bpKQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/live/aqz-KE-bpKQ')).toBe('aqz-KE-bpKQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/watch')).toBeNull();
    expect(extractYouTubeVideoId('bukan-url')).toBeNull();
  });
});
