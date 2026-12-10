import { SignJWT, jwtVerify } from 'jose';
import { SOCKET_TOKEN_TTL_SECONDS } from '../shared/constants';
import { prisma } from '../shared/db';
import type { SessionPayload } from './session';

/**
 * Reads and encodes SOCKET_TOKEN_SECRET for HS256 socket handshake tokens.
 *
 * @returns Encoded secret key bytes.
 * @throws Error if SOCKET_TOKEN_SECRET is missing or shorter than 16 characters.
 */
function getSocketSecretKey(): Uint8Array {
  const secret = process.env.SOCKET_TOKEN_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('SOCKET_TOKEN_SECRET must be configured with at least 16 characters');
  }
  return new TextEncoder().encode(secret);
}

/**
 * Issues a short-lived (300s) token for Socket.io handshake authentication.
 *
 * @param user Authenticated session user.
 * @returns Signed compact JWT.
 */
export async function signSocketToken(user: SessionPayload): Promise<string> {
  return new SignJWT({
    email: user.email,
    displayName: user.displayName,
    sv: user.sessionVersion,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime(`${SOCKET_TOKEN_TTL_SECONDS}s`)
    .sign(getSocketSecretKey());
}

/**
 * Verifies a Socket.io handshake token and returns user claims if unexpired.
 *
 * @param token Compact JWT passed in socket.handshake.auth.token.
 * @returns Verified SessionPayload or null when invalid/expired.
 */
export async function verifySocketToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSocketSecretKey());
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.displayName !== 'string'
    ) {
      return null;
    }
    const sessionVersion = typeof payload.sv === 'number' ? payload.sv : 0;
    const stored = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { sessionVersion: true },
    });
    if (!stored || stored.sessionVersion !== sessionVersion) return null;

    return {
      userId: payload.sub,
      email: payload.email,
      displayName: payload.displayName,
      sessionVersion,
    };
  } catch {
    return null;
  }
}
