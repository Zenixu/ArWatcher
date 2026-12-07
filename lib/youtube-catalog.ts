export type YouTubePick = {
  videoId: string;
  title: string;
  channel: string;
};

/**
 * Curated fallback catalog so the picker works without a YouTube API key.
 * All entries are Blender Foundation open movies (CC-BY).
 */
export const YOUTUBE_CATALOG: YouTubePick[] = [
  { videoId: 'aqz-KE-bpKQ', title: 'Big Buck Bunny', channel: 'Blender' },
  { videoId: 'eRsGyueVLvQ', title: 'Sintel', channel: 'Blender' },
  { videoId: 'R6MlUcmOul8', title: 'Tears of Steel', channel: 'Blender' },
  { videoId: 'TLkA0RELQ1g', title: 'Elephants Dream', channel: 'Blender' },
  { videoId: 'WhWc3b3KhnY', title: 'Spring', channel: 'Blender' },
  { videoId: 'Y-rmzh0PI3c', title: 'Cosmos Laundromat', channel: 'Blender' },
];

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Builds a canonical YouTube watch URL from a validated video id.
 *
 * @param videoId 11-character YouTube id.
 * @returns Watch URL, or null when the id is malformed.
 */
export function buildYouTubeWatchUrl(videoId: string): string | null {
  return VIDEO_ID_PATTERN.test(videoId) ? `https://www.youtube.com/watch?v=${videoId}` : null;
}

/**
 * Filters the curated catalog by a case-insensitive title/channel match.
 *
 * @param query Free-text search, empty to return the whole catalog.
 * @returns Matching catalog entries.
 */
export function filterYouTubeCatalog(query: string): YouTubePick[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return YOUTUBE_CATALOG;
  return YOUTUBE_CATALOG.filter(
    (item) =>
      item.title.toLowerCase().includes(needle) || item.channel.toLowerCase().includes(needle),
  );
}

/**
 * Returns the thumbnail URL for a YouTube video id.
 *
 * @param videoId 11-character YouTube id.
 * @returns Thumbnail URL served by YouTube.
 */
export function youTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}
