import { NextResponse } from 'next/server';
import { apiError } from '@/lib/shared/api-response';
import { SESSION_COOKIE_NAME } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { getSessionCookieOptions, getSessionUser, signSessionToken } from '@/lib/auth/session';
import { passwordChangeSchema } from '@/lib/room/validation';

/**
 * Changes the signed-in user's password and revokes all previously issued sessions.
 *
 * @param request JSON body with `currentPassword` and `newPassword`.
 * @returns 200 with a refreshed session cookie, or 401/422 JSON error.
 */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(422, 'INVALID_INPUT', 'Body JSON tidak valid');
  }

  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message ?? 'Input tidak valid');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { passwordHash: true, sessionVersion: true },
  });
  if (!user) return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  if (!user.passwordHash) {
    return apiError(409, 'PASSWORD_NOT_SET', 'Akun ini login lewat Google dan belum punya password');
  }
  if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return apiError(401, 'INVALID_PASSWORD', 'Password lama salah');
  }

  const sessionVersion = user.sessionVersion + 1;
  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id: session.userId },
    data: { passwordHash, sessionVersion },
  });

  const token = await signSessionToken({
    userId: session.userId,
    email: session.email,
    displayName: session.displayName,
    sessionVersion,
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
