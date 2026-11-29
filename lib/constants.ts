export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const ROOM_EXPIRY_HOURS = 24;

export const SESSION_COOKIE_NAME = 'arwatcher_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
export const SOCKET_TOKEN_TTL_SECONDS = 300;

export const HEARTBEAT_INTERVAL_MS = 3000;
export const DB_PERSIST_DEBOUNCE_MS = 10_000;
export const HOST_DISCONNECT_GRACE_MS = 5000;
export const CLOCK_SYNC_SAMPLE_COUNT = 5;
export const CLOCK_SYNC_REFRESH_MS = 30_000;
export const YOUTUBE_SEEK_POLL_MS = 500;
export const YOUTUBE_CAPTION_POLL_MS = 1200;
export const OVERLAY_CONTROLS_VISIBLE_MS = 3000;
export const SEEK_NOTICE_VISIBLE_MS = 2600;
export const CAPTION_LANGUAGE_PATTERN = /^[a-zA-Z0-9-]{2,12}$/;
export const YOUTUBE_SEEK_THRESHOLD_SEC = 1.5;
export const YOUTUBE_END_THRESHOLD_SEC = 1;

export const DRIFT_IGNORE_SEC = 0.3;
export const DRIFT_SEEK_SEC = 2.0;

export const CHAT_MAX_LENGTH = 500;
export const BOOKMARK_MAX_LENGTH = 120;
export const MESSAGES_PAGE_SIZE = 50;

export const EMOJI_WHITELIST = ['👍', '😂', '😮', '🔥', '👏', '❓'] as const;
export type AllowedEmoji = (typeof EMOJI_WHITELIST)[number];

export const AUTH_RATE_LIMIT_MAX = 10;
export const JOIN_RATE_LIMIT_MAX = 20;
export const RATE_LIMIT_WINDOW_MS = 60_000;

// Local uploads stream straight to disk, so the cap is bounded by free space, not RAM.
export const LOCAL_UPLOAD_MAX_VIDEO_BYTES = 8 * 1024 * 1024 * 1024;
export const LOCAL_UPLOAD_MAX_SUBTITLE_BYTES = 2 * 1024 * 1024;
export const LOCAL_UPLOAD_MIN_FREE_BYTES = 2 * 1024 * 1024 * 1024;
export const LOCAL_UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;
export const LOCAL_UPLOAD_SWEEP_INTERVAL_MS = 60 * 60 * 1000;
export const UPLOAD_RATE_LIMIT_MAX = 10;
export const UPLOAD_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
