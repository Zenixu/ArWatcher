import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolveUploadPath, touchUploadIfStale } from '@/lib/media/local-media';

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Streams a file to the response without crashing when the client aborts.
 *
 * A video element aborts its request when the host swaps media or seeks away.
 * The raw Node-to-Web adapter throws "Controller is already closed" in that case,
 * so enqueue only while the consumer has not cancelled.
 *
 * @param filePath Absolute path of the file to serve.
 * @param range Optional inclusive byte range for a partial (206) response.
 * @returns Web stream that destroys the file stream on cancel.
 */
function toSafeWebStream(filePath: string, range?: { start: number; end: number }): ReadableStream {
  const stream = createReadStream(filePath, range);
  let cancelled = false;
  return new ReadableStream({
    start(controller) {
      stream.on('data', (chunk) => {
        if (!cancelled) controller.enqueue(chunk);
      });
      stream.on('end', () => {
        if (!cancelled) controller.close();
      });
      stream.on('error', () => {
        if (!cancelled) controller.error(new Error('Media stream failed'));
      });
    },
    cancel() {
      cancelled = true;
      stream.destroy();
    },
  });
}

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

  // Keep the file alive while it is actually watched; the sweep then measures idle time.
  await touchUploadIfStale(filePath, fileStat.mtimeMs);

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
    return new Response(toSafeWebStream(filePath), { headers });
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
  return new Response(toSafeWebStream(filePath, { start, end: safeEnd }), { status: 206, headers });
}
