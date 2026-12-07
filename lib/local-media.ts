import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, rm, stat, statfs, utimes } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Uploads are temporary room assets. On a deployed box, point LOCAL_UPLOAD_DIR at its disk.
const UPLOAD_DIR = process.env.LOCAL_UPLOAD_DIR
  ? path.resolve(process.env.LOCAL_UPLOAD_DIR)
  : path.join(process.cwd(), 'uploads');
const UPLOAD_FILE_PATTERN = /^[a-f0-9-]{36}\.(mp4|webm|vtt)$/;
const PUBLIC_MEDIA_PATTERN = /^\/api\/media\/([a-f0-9-]{36}\.(?:mp4|webm|vtt))$/;
// Serving a file refreshes its mtime at most once a minute, so a playing video is never swept mid-session.
const UPLOAD_ACCESS_TOUCH_MS = 60_000;

export type UploadExtension = '.mp4' | '.webm' | '.vtt';

export type UploadTarget = {
  id: string;
  fileName: string;
  filePath: string;
  url: string;
};

/** Raised when a streamed upload exceeds the configured byte budget. */
export class UploadTooLargeError extends Error {
  constructor(public readonly limitBytes: number) {
    super('File melebihi batas ukuran');
    this.name = 'UploadTooLargeError';
  }
}

/**
 * Resolves a stored upload file name to an absolute path inside the upload directory.
 *
 * @param fileName Stored name such as `<uuid>.mp4`.
 * @returns Absolute path, or null when the name is malformed or escapes the upload dir.
 */
export function resolveUploadPath(fileName: string): string | null {
  if (!UPLOAD_FILE_PATTERN.test(fileName)) return null;
  return path.join(UPLOAD_DIR, fileName);
}

/**
 * Creates a fresh random upload target without touching the filesystem.
 *
 * @param extension Lowercase extension including the dot.
 * @returns Identifier, file name, absolute path, and public media URL.
 */
export function createUploadTarget(extension: UploadExtension): UploadTarget {
  const id = randomUUID();
  const fileName = `${id}${extension}`;
  return {
    id,
    fileName,
    filePath: path.join(UPLOAD_DIR, fileName),
    url: `/api/media/${fileName}`,
  };
}

/**
 * Converts a public media URL back into its stored file path.
 *
 * @param url Public URL such as `/api/media/<uuid>.mp4`.
 * @returns Absolute path, or null when the URL is not a local upload.
 */
export function uploadUrlToFilePath(url: string): string | null {
  const match = PUBLIC_MEDIA_PATTERN.exec(url.trim());
  const fileName = match?.[1];
  return fileName ? resolveUploadPath(fileName) : null;
}

/**
 * Streams a request body to disk while enforcing a byte budget, so large movies never sit in RAM.
 *
 * @param stream Incoming request body stream.
 * @param filePath Destination path created by createUploadTarget.
 * @param maxBytes Maximum accepted size.
 * @returns Number of bytes written.
 * @throws UploadTooLargeError when the stream exceeds maxBytes; the partial file is removed.
 */
export async function writeUploadStream(
  stream: ReadableStream<Uint8Array>,
  filePath: string,
  maxBytes: number,
): Promise<number> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  let written = 0;

  const counter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      written += chunk.length;
      if (written > maxBytes) {
        callback(new UploadTooLargeError(maxBytes));
        return;
      }
      callback(null, chunk);
    },
  });

  try {
    await pipeline(Readable.fromWeb(stream as Parameters<typeof Readable.fromWeb>[0]), counter, createWriteStream(filePath));
  } catch (error) {
    await removeUploadFile(filePath);
    throw error;
  }

  return written;
}

/**
 * Writes a small in-memory payload (subtitles) to the upload directory.
 *
 * @param bytes File contents.
 * @param filePath Destination path created by createUploadTarget.
 */
export async function writeUploadBuffer(bytes: Buffer, filePath: string): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  await pipeline(Readable.from(bytes), createWriteStream(filePath));
}

/**
 * Deletes one upload file and ignores "already gone" errors.
 *
 * @param filePath Absolute path to remove.
 */
export async function removeUploadFile(filePath: string): Promise<void> {
  await rm(filePath, { force: true }).catch(() => undefined);
}

/**
 * Checks free disk space before accepting a large upload.
 *
 * @param requiredBytes Bytes the caller intends to write.
 * @returns True when the filesystem has enough room plus a safety margin.
 */
export async function hasFreeDiskSpace(requiredBytes: number): Promise<boolean> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const info = await statfs(UPLOAD_DIR).catch(() => null);
  if (!info) return true;
  const available = Number(info.bavail) * Number(info.bsize);
  return available > requiredBytes;
}

/**
 * Deletes every local upload referenced by a room so closing a session leaves no movie files.
 *
 * @param urls Media and subtitle URLs currently attached to the room.
 * @returns Number of removed files.
 */
export async function deleteUploadsByUrl(urls: Array<string | null | undefined>): Promise<number> {
  let removed = 0;
  for (const url of urls) {
    if (!url) continue;
    const filePath = uploadUrlToFilePath(url);
    if (!filePath) continue;
    await removeUploadFile(filePath);
    removed += 1;
  }
  return removed;
}

/**
 * Refreshes a file's mtime while it is being served, so retention measures idle time
 * instead of time since upload. Only metadata changes; no extra disk bytes are used.
 *
 * @param filePath Absolute path of the file being streamed.
 * @param mtimeMs Current mtime from the caller's stat, to skip a second stat call.
 * @returns Nothing; failures are ignored because the route already has the file open.
 */
export async function touchUploadIfStale(filePath: string, mtimeMs: number): Promise<void> {
  if (Date.now() - mtimeMs < UPLOAD_ACCESS_TOUCH_MS) return;
  try {
    const now = new Date();
    await utimes(filePath, now, now);
  } catch {
    // A concurrent sweep may have removed the file; the stream will fail and the player shows the error.
  }
}
/**
 * Deletes upload files older than the retention window so movie uploads cannot fill the disk.
 *
 * @param maxAgeMs Maximum allowed file age in milliseconds.
 * @returns Number of removed files.
 */
export async function sweepOldUploads(maxAgeMs: number): Promise<number> {
  const entries = await readdir(UPLOAD_DIR).catch(() => [] as string[]);
  const cutoff = Date.now() - maxAgeMs;
  let removed = 0;

  for (const entry of entries) {
    if (!UPLOAD_FILE_PATTERN.test(entry)) continue;
    const filePath = path.join(UPLOAD_DIR, entry);
    const info = await stat(filePath).catch(() => null);
    if (!info || info.mtimeMs >= cutoff) continue;
    await removeUploadFile(filePath);
    removed += 1;
  }

  return removed;
}
