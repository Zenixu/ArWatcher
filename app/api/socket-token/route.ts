import { NextResponse } from 'next/server';
import { apiError } from '@/lib/shared/api-response';
import { SOCKET_TOKEN_TTL_SECONDS } from '@/lib/shared/constants';
import { getSessionUser } from '@/lib/auth/session';
import { signSocketToken } from '@/lib/auth/socket-token';

/**
 * Mints a short-lived Socket.io handshake token for the currently authenticated user.
 *
 * @returns 200 `{ token, expiresIn }` or 401 UNAUTHENTICATED.
 */
export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }

  const token = await signSocketToken(user);
  return NextResponse.json({ token, expiresIn: SOCKET_TOKEN_TTL_SECONDS });
}
