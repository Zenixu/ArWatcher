import { NextResponse } from 'next/server';
import { apiError } from '@/lib/shared/api-response';
import { SESSION_COOKIE_NAME } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import { getSessionUser } from '@/lib/auth/session';

/**
 * Revokes every session of the signed-in user, including the current browser.
 *
 * @returns 200 with the session cookie cleared, or 401 when not signed in.
 */
export async function POST() {
  const session = await getSessionUser();
  if (!session) return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');

  await prisma.user.update({
    where: { id: session.userId },
    data: { sessionVersion: { increment: 1 } },
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', { path: '/', maxAge: 0 });
  return response;
}
