import { SignJWT, jwtVerify } from 'jose';

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo';
const OAUTH_STATE_TTL_SECONDS = 600;
const OAUTH_STATE_AUDIENCE = 'arwatcher-google-oauth';
const GOOGLE_FETCH_TIMEOUT_MS = 10_000;

/** httpOnly cookie that carries the signed OAuth state between start and callback. */
export const OAUTH_STATE_COOKIE = 'arwatcher_oauth_state';

/** OAuth client settings resolved from env; redirectUri must match the Google console entry. */
export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

/** Minimal Google profile fields the app stores. */
export type GoogleProfile = {
  googleId: string;
  email: string;
  name: string;
};

/**
 * Reads Google OAuth settings from env.
 *
 * @param origin Request origin used to build the default redirect URI.
 * @returns Config, or null when the client id/secret are not configured.
 */
export function getGoogleConfig(origin: string): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() || `${origin}/api/auth/google/callback`;
  return { clientId, clientSecret, redirectUri };
}

/**
 * Resolves the public origin used for absolute redirects.
 *
 * Behind a tunnel or reverse proxy the request origin can be the internal address
 * (for example `http://localhost:3000`), so the configured public URL wins when set.
 *
 * @param fallback Origin derived from the incoming request.
 * @returns Origin without a trailing slash.
 */
export function resolveAppOrigin(fallback: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return (configured || fallback).replace(/\/+$/, '');
}

/**
 * Keeps post-login redirects on this site.
 *
 * @param next Raw `next` query value.
 * @returns A local path starting with `/`, otherwise `/dashboard`.
 */
export function safeNextPath(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

/**
 * Builds the Google consent screen URL.
 *
 * @param config Google OAuth client settings.
 * @param state Signed anti-CSRF state token.
 * @returns Absolute authorization URL.
 */
export function buildGoogleAuthUrl(config: GoogleConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
}

/**
 * Encodes SESSION_SECRET for HMAC signing of the OAuth state token.
 *
 * @returns Encoded secret key bytes.
 * @throws Error when SESSION_SECRET is missing or too short.
 */
function getStateSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('SESSION_SECRET must be configured with at least 16 characters');
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs the OAuth state so the callback can trust it without a server-side store.
 *
 * @param next Local path to open after login.
 * @returns Compact JWT valid for ten minutes.
 */
export async function signOAuthState(next: string): Promise<string> {
  return new SignJWT({ next: safeNextPath(next) })
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(OAUTH_STATE_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${OAUTH_STATE_TTL_SECONDS}s`)
    .sign(getStateSecretKey());
}

/**
 * Verifies an OAuth state token from the callback.
 *
 * @param token State value returned by Google.
 * @returns The stored redirect path, or null when the token is invalid or expired.
 */
export async function verifyOAuthState(token: string): Promise<{ next: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getStateSecretKey(), {
      audience: OAUTH_STATE_AUDIENCE,
    });
    if (typeof payload.next !== 'string') return null;
    return { next: safeNextPath(payload.next) };
  } catch {
    return null;
  }
}

/**
 * Exchanges the authorization code for an access token.
 *
 * @param config Google OAuth client settings.
 * @param code Authorization code from the callback.
 * @returns Access token, or null when Google rejects the exchange.
 */
export async function exchangeGoogleCode(
  config: GoogleConfig,
  code: string,
): Promise<{ accessToken: string } | null> {
  try {
    const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: 'authorization_code',
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: unknown };
    return typeof data.access_token === 'string' ? { accessToken: data.access_token } : null;
  } catch {
    return null;
  }
}

/**
 * Fetches the signed-in Google profile with the access token.
 *
 * @param accessToken OAuth access token.
 * @returns Normalized profile, or null when fields are missing.
 */
export async function fetchGoogleProfile(accessToken: string): Promise<GoogleProfile | null> {
  try {
    const res = await fetch(GOOGLE_USERINFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      sub?: unknown;
      email?: unknown;
      email_verified?: unknown;
      name?: unknown;
    };
    if (
      typeof data.sub !== 'string' ||
      typeof data.email !== 'string' ||
      data.email_verified !== true
    ) {
      return null;
    }
    const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : data.email;
    return { googleId: data.sub, email: data.email.toLowerCase(), name: name.slice(0, 40) };
  } catch {
    return null;
  }
}
