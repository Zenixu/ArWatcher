import { apiError } from '@/lib/shared/api-response';
import {
  LOCAL_UPLOAD_MAX_SUBTITLE_BYTES,
  LOCAL_UPLOAD_MAX_VIDEO_BYTES,
  UPLOAD_RATE_LIMIT_MAX,
  UPLOAD_RATE_LIMIT_WINDOW_MS,
} from '@/lib/shared/constants';
import {
  createUploadTarget,
  hasFreeDiskSpace,
  UploadTooLargeError,
  writeUploadBuffer,
  writeUploadStream,
} from '@/lib/media/local-media';
import {
  InvalidMediaError,
  MediaToolMissingError,
  prepareVideoUpload,
} from '@/lib/media/media-process';
import { checkRateLimit } from '@/lib/room/rate-limit';
import { getSessionUser } from '@/lib/auth/session';
import { toWebVtt } from '@/lib/media/subtitle';

export const runtime = 'nodejs';

const VIDEO_EXTENSIONS = new Set(['.mp4', '.m4v', '.mov', '.mkv', '.webm']);
const SUBTITLE_EXTENSIONS = new Set(['.vtt', '.srt']);

/**
 * Returns the lowercase extension of a client-supplied file name.
 *
 * @param fileName Raw file name from the query string.
 * @returns Extension including the dot, or an empty string.
 */
function extensionOf(fileName: string): string {
  const index = fileName.lastIndexOf('.');
  return index === -1 ? '' : fileName.slice(index).toLowerCase();
}

/**
 * Stores a local movie or subtitle by streaming the request body to disk.
 *
 * Movies are probed with ffprobe; MKV/MOV files are remuxed to MP4 without re-encoding video.
 * The body must be the raw file bytes, with `kind` and `name` supplied as query parameters.
 *
 * @param request Raw binary request body.
 * @returns JSON with the public media URL and processing metadata.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');

  const rate = checkRateLimit(
    `upload:${user.userId}`,
    UPLOAD_RATE_LIMIT_MAX,
    UPLOAD_RATE_LIMIT_WINDOW_MS,
  );
  if (!rate.allowed) {
    return apiError(429, 'RATE_LIMITED', 'Terlalu banyak upload. Coba lagi beberapa menit lagi.');
  }

  const params = new URL(request.url).searchParams;
  const kind = params.get('kind');
  const originalName = params.get('name') ?? '';
  const extension = extensionOf(originalName);
  const isVideo = kind === 'video';

  if (kind !== 'video' && kind !== 'subtitle') {
    return apiError(422, 'INVALID_UPLOAD', 'Jenis upload harus video atau subtitle');
  }
  if (isVideo && !VIDEO_EXTENSIONS.has(extension)) {
    return apiError(422, 'INVALID_UPLOAD', 'Video harus .mp4, .m4v, .mov, .mkv, atau .webm');
  }
  if (!isVideo && !SUBTITLE_EXTENSIONS.has(extension)) {
    return apiError(422, 'INVALID_UPLOAD', 'Subtitle harus .vtt atau .srt');
  }

  const limit = isVideo ? LOCAL_UPLOAD_MAX_VIDEO_BYTES : LOCAL_UPLOAD_MAX_SUBTITLE_BYTES;
  const declaredSize = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredSize) && declaredSize > limit) {
    return apiError(413, 'FILE_TOO_LARGE', `Ukuran file maksimal ${formatGigabytes(limit)}`);
  }
  if (!request.body) {
    return apiError(422, 'INVALID_UPLOAD', 'File tidak terkirim');
  }
  if (declaredSize > 0 && !(await hasFreeDiskSpace(declaredSize))) {
    return apiError(507, 'INSUFFICIENT_STORAGE', 'Ruang penyimpanan server tidak cukup');
  }

  try {
    if (!isVideo) {
      const bytes = Buffer.from(await request.arrayBuffer());
      if (bytes.length > limit) {
        return apiError(413, 'FILE_TOO_LARGE', 'Subtitle maksimal 2 MB');
      }
      const target = createUploadTarget('.vtt');
      const payload = extension === '.srt' ? Buffer.from(toWebVtt(bytes.toString('utf8'))) : bytes;
      await writeUploadBuffer(payload, target.filePath);
      return Response.json({
        url: target.url,
        kind,
        fileName: originalName,
        size: payload.length,
        remuxed: false,
      });
    }

    const targetExtension = extension === '.webm' ? '.webm' : '.mp4';
    const target = createUploadTarget(targetExtension);
    const size = await writeUploadStream(request.body, target.filePath, limit);
    const prepared = await prepareVideoUpload(target, extension);

    return Response.json({
      url: prepared.url,
      kind,
      fileName: originalName,
      size,
      remuxed: prepared.remuxed,
      durationSec: Math.round(prepared.probe.durationSec),
      videoCodec: prepared.probe.videoCodec,
    });
  } catch (error) {
    if (error instanceof UploadTooLargeError) {
      return apiError(413, 'FILE_TOO_LARGE', `Ukuran file maksimal ${formatGigabytes(limit)}`);
    }
    if (error instanceof MediaToolMissingError) {
      return apiError(503, 'MEDIA_TOOL_MISSING', 'Server belum menyiapkan ffmpeg untuk memproses video');
    }
    if (error instanceof InvalidMediaError) {
      return apiError(422, 'INVALID_MEDIA', error.message);
    }
    throw error;
  }
}

/**
 * Formats a byte limit for user-facing error messages.
 *
 * @param bytes Byte count.
 * @returns Human-readable size such as `8 GB`.
 */
function formatGigabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024 * 1024))} GB`;
}
