import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  createUploadTarget,
  removeUploadFile,
  type UploadTarget,
} from './local-media';

const execFileAsync = promisify(execFile);
const FFMPEG_TIMEOUT_MS = 15 * 60 * 1000;
const PROBE_MAX_BUFFER = 4 * 1024 * 1024;

/** Codecs Chromium can decode without a server-side transcode. */
const BROWSER_VIDEO_CODECS = new Set(['h264', 'vp8', 'vp9', 'av1']);
/** Audio codecs that can be copied into MP4/WebM without re-encoding. */
const COPYABLE_AUDIO_CODECS = new Set(['aac', 'mp3']);
const WEBM_AUDIO_CODECS = new Set(['opus', 'vorbis']);

export type MediaProbe = {
  container: string;
  videoCodec: string | null;
  audioCodec: string | null;
  durationSec: number;
};

export type PreparedVideo = {
  url: string;
  fileName: string;
  remuxed: boolean;
  probe: MediaProbe;
};

/** Raised when the uploaded file is not a playable, browser-safe video. */
export class InvalidMediaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMediaError';
  }
}

/** Raised when ffmpeg/ffprobe is not installed on the host. */
export class MediaToolMissingError extends Error {
  constructor() {
    super('Server tidak menemukan ffmpeg/ffprobe');
    this.name = 'MediaToolMissingError';
  }
}

type ProbeJson = {
  format?: { format_name?: string; duration?: string };
  streams?: Array<{ codec_type?: string; codec_name?: string }>;
};

/**
 * Wraps child_process failures into errors the API layer can translate.
 *
 * @param error Error thrown by execFile.
 * @param message Message used for malformed media files.
 * @returns Never returns; always throws a typed error.
 */
function rethrowToolError(error: unknown, message: string): never {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'ENOENT') throw new MediaToolMissingError();
  throw new InvalidMediaError(message);
}

/**
 * Reads container and codec metadata with ffprobe.
 *
 * @param filePath Absolute path to the uploaded file.
 * @returns Container name, codecs, and duration.
 * @throws MediaToolMissingError when ffprobe is unavailable.
 * @throws InvalidMediaError when the file cannot be parsed as media.
 */
export async function probeMedia(filePath: string): Promise<MediaProbe> {
  let stdout: string;
  try {
    const result = await execFileAsync(
      'ffprobe',
      ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { maxBuffer: PROBE_MAX_BUFFER, timeout: 30_000 },
    );
    stdout = result.stdout;
  } catch (error) {
    rethrowToolError(error, 'File video tidak dapat dibaca. Pastikan file tidak rusak.');
  }

  let parsed: ProbeJson;
  try {
    parsed = JSON.parse(stdout) as ProbeJson;
  } catch {
    throw new InvalidMediaError('Metadata video tidak dapat dibaca');
  }

  const streams = parsed.streams ?? [];
  const video = streams.find((stream) => stream.codec_type === 'video');
  const audio = streams.find((stream) => stream.codec_type === 'audio');
  const duration = Number(parsed.format?.duration ?? 0);

  return {
    container: parsed.format?.format_name ?? 'unknown',
    videoCodec: video?.codec_name ?? null,
    audioCodec: audio?.codec_name ?? null,
    durationSec: Number.isFinite(duration) ? duration : 0,
  };
}

/**
 * Decides whether the file can be served as-is or needs a container remux.
 *
 * @param probe Metadata from probeMedia.
 * @param extension Source extension including the dot.
 * @returns True when no remux is required.
 */
function isDirectlyPlayable(probe: MediaProbe, extension: string): boolean {
  const isMp4Container = probe.container.includes('mp4');
  const isWebmContainer = probe.container.includes('webm') || probe.container.includes('matroska');

  if (extension === '.mp4' && isMp4Container) {
    return probe.audioCodec === null || COPYABLE_AUDIO_CODECS.has(probe.audioCodec);
  }
  if (extension === '.webm' && isWebmContainer) {
    return probe.audioCodec === null || WEBM_AUDIO_CODECS.has(probe.audioCodec);
  }
  return false;
}

/**
 * Remuxes a movie into MP4 without re-encoding video; unsupported audio becomes AAC.
 *
 * @param inputPath Source file.
 * @param outputPath Destination MP4 path.
 * @param probe Source metadata used to pick the audio strategy.
 */
async function remuxToMp4(inputPath: string, outputPath: string, probe: MediaProbe): Promise<void> {
  const copyAudio = probe.audioCodec === null || COPYABLE_AUDIO_CODECS.has(probe.audioCodec);
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    inputPath,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    '-c:v',
    'copy',
    ...(copyAudio ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '192k']),
    '-sn',
    '-dn',
    '-movflags',
    '+faststart',
    '-max_muxing_queue_size',
    '4096',
    outputPath,
  ];

  try {
    await execFileAsync('ffmpeg', args, { timeout: FFMPEG_TIMEOUT_MS, maxBuffer: PROBE_MAX_BUFFER });
  } catch (error) {
    await removeUploadFile(outputPath);
    rethrowToolError(error, 'Video gagal diproses. Coba file lain atau konversi ke MP4 H.264.');
  }
}

/**
 * Validates an uploaded movie and prepares it for browser playback.
 *
 * @param input Upload target that already contains the written file.
 * @param sourceExtension Original lowercase extension such as `.mkv`.
 * @returns Public URL, file name, and whether a remux happened.
 * @throws InvalidMediaError when the codec is not browser-safe.
 * @throws MediaToolMissingError when ffmpeg is unavailable.
 */
export async function prepareVideoUpload(
  input: UploadTarget,
  sourceExtension: string,
): Promise<PreparedVideo> {
  const probe = await probeMedia(input.filePath);

  if (!probe.videoCodec) {
    await removeUploadFile(input.filePath);
    throw new InvalidMediaError('File tidak berisi stream video');
  }
  if (!BROWSER_VIDEO_CODECS.has(probe.videoCodec)) {
    await removeUploadFile(input.filePath);
    throw new InvalidMediaError(
      `Codec video "${probe.videoCodec}" tidak didukung browser. Gunakan H.264, VP9, atau AV1.`,
    );
  }

  if (isDirectlyPlayable(probe, sourceExtension)) {
    return { url: input.url, fileName: input.fileName, remuxed: false, probe };
  }

  const target = createUploadTarget('.mp4');
  await remuxToMp4(input.filePath, target.filePath, probe);
  await removeUploadFile(input.filePath);

  return { url: target.url, fileName: target.fileName, remuxed: true, probe };
}
