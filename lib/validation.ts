import { randomInt } from 'node:crypto';
import { z } from 'zod';
import {
  BOOKMARK_MAX_LENGTH,
  CHAT_MAX_LENGTH,
  EMOJI_WHITELIST,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from './constants';

export type ClassifiedMedia = {
  mediaUrl: string;
  mediaType: 'youtube' | 'mp4' | 'hls';
};

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

const DEMO_PATH_PATTERN = /^\/demo\/[a-zA-Z0-9_-]+\.mp4$/;
const LOCAL_MEDIA_PATH_PATTERN = /^\/api\/media\/[a-f0-9-]{36}\.(mp4|webm)$/;
const LOCAL_SUBTITLE_PATH_PATTERN = /^\/api\/media\/[a-f0-9-]{36}\.vtt$/;
const ROOM_CODE_PATTERN = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

export const registerSchema = z.object({
  email: z.string().trim().email('Email tidak valid').max(255).toLowerCase(),
  password: z.string().min(8, 'Password minimal 8 karakter').max(128),
  displayName: z.string().trim().min(2, 'Nama tampilan minimal 2 karakter').max(40),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Email tidak valid').max(255).toLowerCase(),
  password: z.string().min(1, 'Password wajib diisi').max(128),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Nama tampilan minimal 2 karakter').max(40),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Password lama wajib diisi').max(128),
  newPassword: z.string().min(8, 'Password baru minimal 8 karakter').max(128),
});

export const preferencesSchema = z.object({
  textScale: z.number().int().refine((value) => [100, 110, 120].includes(value)),
  reduceMotion: z.boolean(),
  subtitleSize: z.number().int().refine((value) => [14, 18, 22].includes(value)),
  theme: z.enum(['dark', 'light']).default('dark'),
});

export type UserPreferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  textScale: 100,
  reduceMotion: false,
  subtitleSize: 18,
  theme: 'dark',
};

export const roomSettingsSchema = z.object({
  title: z.string().trim().min(2, 'Judul room minimal 2 karakter').max(60).optional(),
  allowRequests: z.boolean().optional(),
});

export const roomVisibilitySchema = z.enum(['private', 'public']);
export const createRoomSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Nama room minimal 2 karakter')
    .max(60, 'Nama room maksimal 60 karakter'),
  visibility: roomVisibilitySchema,
  mediaUrl: z.string().trim().min(1, 'URL video wajib diisi').max(2048),
  legalConfirmed: z.literal(true, {
    error: 'Konfirmasi legalitas sumber video wajib dicentang',
  }),
});

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(ROOM_CODE_PATTERN, 'Kode room harus 6 karakter valid');

export const chatBodySchema = z
  .string()
  .trim()
  .min(1, 'Pesan tidak boleh kosong')
  .max(CHAT_MAX_LENGTH, `Pesan maksimal ${CHAT_MAX_LENGTH} karakter`);

export const bookmarkNoteSchema = z
  .string()
  .trim()
  .min(1, 'Catatan penanda tidak boleh kosong')
  .max(BOOKMARK_MAX_LENGTH, `Catatan maksimal ${BOOKMARK_MAX_LENGTH} karakter`);

export const emojiSchema = z.enum(EMOJI_WHITELIST);

/**
 * Checks whether a hostname resolves syntactically to a private, loopback, or internal host.
 *
 * @param hostname Lowercase hostname from URL parser.
 * @returns True if the host is disallowed for external media URLs.
 */
function isPrivateOrLocalHostname(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    clean === 'localhost' ||
    clean === '0.0.0.0' ||
    clean === '::1' ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal') ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80')
  ) {
    return true;
  }

  const ipv4Parts = clean.split('.');
  if (ipv4Parts.length === 4 && ipv4Parts.every((p) => /^\d+$/.test(p))) {
    const [a, b] = ipv4Parts.map(Number);
    if (a === undefined || b === undefined) {
      return true;
    }
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

/**
 * Verifies that a YouTube URL references a concrete video identifier.
 *
 * @param parsed Parsed HTTPS URL targeting a known YouTube host.
 * @returns True when a video ID is present in query params or pathname.
 */
function hasValidYouTubeVideoId(parsed: URL): boolean {
  const host = parsed.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    return Boolean(seg && /^[a-zA-Z0-9_-]{6,20}$/.test(seg));
  }

  const vParam = parsed.searchParams.get('v');
  if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
    return true;
  }

  const pathMatch = parsed.pathname.match(/^\/(embed|shorts|live)\/([a-zA-Z0-9_-]{6,20})/);
  return Boolean(pathMatch);
}

/**
 * Checks whether a URL points to a locally uploaded subtitle file.
 *
 * @param rawUrl Candidate URL.
 * @returns True when the URL matches the local subtitle upload route.
 */
export function isLocalSubtitleUrl(rawUrl: string): boolean {
  return LOCAL_SUBTITLE_PATH_PATTERN.test(rawUrl.trim());
}

/**
 * Validates a room media URL and derives mediaType purely on the server without outbound requests.
 *
 * @param rawUrl User-supplied media URL or internal /demo/*.mp4 path.
 * @returns Validation result containing normalized URL and derived mediaType, or error message.
 */
export function validateAndClassifyMediaUrl(
  rawUrl: string,
): { ok: true; data: ClassifiedMedia } | { ok: false; message: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.includes('..')) {
    return { ok: false, message: 'URL media tidak valid' };
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:')) {
    return { ok: false, message: 'Skema URL tidak diizinkan' };
  }

  if (DEMO_PATH_PATTERN.test(trimmed)) {
    return { ok: true, data: { mediaUrl: trimmed, mediaType: 'mp4' } };
  }
  if (LOCAL_MEDIA_PATH_PATTERN.test(trimmed)) {
    return { ok: true, data: { mediaUrl: trimmed, mediaType: 'mp4' } };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, message: 'Format URL tidak valid' };
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return { ok: false, message: 'URL eksternal wajib memakai https:// tanpa kredensial' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHostname(hostname)) {
    return { ok: false, message: 'Host lokal atau privat tidak diizinkan' };
  }

  const allowlistRaw = process.env.ALLOWED_MEDIA_HOSTS?.trim();
  if (allowlistRaw) {
    const allowlist = allowlistRaw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    if (!allowlist.includes(hostname)) {
      return { ok: false, message: 'Host media tidak termasuk dalam allowlist demo' };
    }
  }

  if (YOUTUBE_HOSTS.has(hostname)) {
    if (!hasValidYouTubeVideoId(parsed)) {
      return { ok: false, message: 'URL YouTube harus mengarah ke video spesifik' };
    }
    return { ok: true, data: { mediaUrl: parsed.toString(), mediaType: 'youtube' } };
  }

  const pathLower = parsed.pathname.toLowerCase();
  if (pathLower.endsWith('.mp4')) {
    return { ok: true, data: { mediaUrl: parsed.toString(), mediaType: 'mp4' } };
  }
  if (pathLower.endsWith('.m3u8')) {
    return { ok: true, data: { mediaUrl: parsed.toString(), mediaType: 'hls' } };
  }

  return {
    ok: false,
    message: 'Hanya mendukung URL YouTube, file .mp4/.m3u8 HTTPS, atau /demo/*.mp4',
  };
}

/**
 * Generates a cryptographically random 6-character room code using the ambiguity-free alphabet.
 *
 * @returns Uppercase 6-character room code.
 */
export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}
