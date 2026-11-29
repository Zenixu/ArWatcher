import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { resolveUploadPath } from '@/lib/local-media';

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Serves a locally uploaded file with byte-range support so video seeking works.
 *
 * @param request Incoming GET request, optionally with a Range header.
 * @param context Dynamic route params containing the upload id.
 * @returns File response, 206 partial response, or 404.
 */
export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const filePath = resolveUploadPath(id);
  if (!filePath) return new Response('Not found', { status: 404 });

  let fileStat;
  try {
    fileStat = await stat(filePath);
  } catch {
    return new Response('Not found', { status: 404 });
  }

  const contentType = filePath.endsWith('.vtt')
    ? 'text/vtt; charset=utf-8'
    : filePath.endsWith('.webm')
      ? 'video/webm'
      : 'video/mp4';
  const range = request.headers.get('range');
  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  };

  if (!range) {
    headers['Content-Length'] = String(fileStat.size);
    return new Response(Readable.toWeb(createReadStream(filePath)) as ReadableStream, { headers });
  }

  const match = range.match(/bytes=(\d*)-(\d*)/);
  if (!match) return new Response('Invalid range', { status: 416 });

  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Number(match[2]) : fileStat.size - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= fileStat.size) {
    return new Response('Invalid range', { status: 416 });
  }

  const safeEnd = Math.min(end, fileStat.size - 1);
  headers['Content-Range'] = `bytes ${start}-${safeEnd}/${fileStat.size}`;
  headers['Content-Length'] = String(safeEnd - start + 1);
  const stream = createReadStream(filePath, { start, end: safeEnd });

  return new Response(Readable.toWeb(stream) as ReadableStream, { status: 206, headers });
}
