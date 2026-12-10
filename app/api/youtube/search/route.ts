import { NextResponse } from 'next/server';
import { apiError } from '@/lib/shared/api-response';
import { YOUTUBE_SEARCH_RATE_MAX, RATE_LIMIT_WINDOW_MS } from '@/lib/shared/constants';
import { checkRateLimit } from '@/lib/room/rate-limit';
import { getSessionUser } from '@/lib/auth/session';
import { filterYouTubeCatalog, type YouTubePick } from '@/lib/media/youtube-catalog';

type YouTubeSearchResponse = {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: { title?: string; channelTitle?: string };
  }>;
};

/**
 * Searches YouTube videos for the in-room picker.
 *
 * Without `YOUTUBE_API_KEY` it serves a curated catalog so the picker still works offline.
 * With a key it proxies YouTube Data API v3 server-side, so the key never reaches the client.
 *
 * @param request GET request with an optional `q` search term.
 * @returns 200 `{ items, source }` or 401/429 JSON error.
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }

  const rate = checkRateLimit(`yt-search:${user.userId}`, YOUTUBE_SEARCH_RATE_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return apiError(429, 'RATE_LIMITED', `Terlalu banyak pencarian. Coba lagi dalam ${rate.retryAfterSec} detik.`);
  }

  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ items: filterYouTubeCatalog(query), source: 'curated' });
  }

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '12',
    safeSearch: 'moderate',
    key: apiKey,
  });
  if (query) params.set('q', query);

  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`YouTube search failed: ${res.status}`);
    const data = (await res.json()) as YouTubeSearchResponse;
    const items: YouTubePick[] = (data.items ?? [])
      .map((item) => ({
        videoId: item.id?.videoId ?? '',
        title: item.snippet?.title ?? 'Tanpa judul',
        channel: item.snippet?.channelTitle ?? 'YouTube',
      }))
      .filter((item) => item.videoId);
    return NextResponse.json({ items, source: 'youtube' });
  } catch {
    // Network/quota failure should not block the room: fall back to the curated catalog.
    return NextResponse.json({ items: filterYouTubeCatalog(query), source: 'curated' });
  }
}
