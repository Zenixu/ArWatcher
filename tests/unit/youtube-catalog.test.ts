import { describe, expect, it } from 'vitest';
import {
  buildYouTubeWatchUrl,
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
});
