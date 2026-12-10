import { NextResponse } from 'next/server';
import { apiError, getClientIp } from '@/lib/shared/api-response';
import { AUTH_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS, SESSION_COOKIE_NAME } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import { verifyPassword } from '@/lib/auth/password';
import { checkRateLimit } from '@/lib/room/rate-limit';
import { getSessionCookieOptions, signSessionToken } from '@/lib/auth/session';
import { loginSchema } from '@/lib/room/validation';

/**
 * Authenticates an existing user with email and password and issues an httpOnly session cookie.
 *
 * @param request HTTP POST request with email and password JSON.
 * @returns 200 with user profile on success, or 401/422/429 JSON error.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`login:${ip}`, AUTH_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return apiError(429, 'RATE_LIMITED', `Terlalu banyak percobaan. Coba lagi dalam ${rate.retryAfterSec} detik.`);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(422, 'INVALID_INPUT', 'Body JSON tidak valid');
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message ?? 'Input tidak valid');
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, displayName: true, passwordHash: true, sessionVersion: true },
  });

  if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return apiError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
  }

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    sessionVersion: user.sessionVersion,
  });

  const response = NextResponse.json({
    user: { id: user.id, email: user.email, displayName: user.displayName },
  });
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
