import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from '../shared/constants';
import { prisma } from '../shared/db';

export type SessionPayload = {
  userId: string;
  email: string;
  displayName: string;
  sessionVersion: number;
};

/**
 * Reads and encodes SESSION_SECRET for HS256 signing.
 *
 * @returns Encoded secret key bytes.
 * @throws Error if SESSION_SECRET is missing or shorter than 16 characters.
 */
function getSessionSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('SESSION_SECRET must be configured with at least 16 characters');
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs an HS256 session JWT for an authenticated user.
 *
 * @param payload Authenticated user identity claims.
 * @returns Compact JWT string.
 */
export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    displayName: payload.displayName,
    sv: payload.sessionVersion,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSessionSecretKey());
}

/**
 * Verifies a session JWT and returns its user claims if valid.
 *
 * @param token Compact JWT string from cookie.
 * @returns Verified SessionPayload or null when invalid/expired.
 */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretKey());
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.displayName !== 'string'
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      email: payload.email,
      displayName: payload.displayName,
      sessionVersion: typeof payload.sv === 'number' ? payload.sv : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Reads and verifies the current request's session cookie via Next.js headers API.
 *
 * @returns SessionPayload if authenticated, otherwise null.
 */
export async function getSessionUser(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;

  // Version check makes password changes and "log out everywhere" revoke older cookies.
  const stored = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { sessionVersion: true },
  });
  if (!stored || stored.sessionVersion !== session.sessionVersion) return null;
  return session;
}

/**
 * Returns standard cookie options for storing the httpOnly session token.
 *
 * @returns Cookie attributes compatible with NextResponse.cookies.set.
 */
export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}
