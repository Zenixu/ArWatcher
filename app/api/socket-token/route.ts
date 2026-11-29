import { NextResponse } from 'next/server';
import { apiError } from '@/lib/api-response';
import { SOCKET_TOKEN_TTL_SECONDS } from '@/lib/constants';
import { getSessionUser } from '@/lib/session';
import { signSocketToken } from '@/lib/socket-token';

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
