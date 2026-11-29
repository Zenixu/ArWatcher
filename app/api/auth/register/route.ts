import { NextResponse } from 'next/server';
import { apiError, getClientIp } from '@/lib/api-response';
import { AUTH_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS, SESSION_COOKIE_NAME } from '@/lib/constants';
import { prisma } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSessionCookieOptions, signSessionToken } from '@/lib/session';
import { registerSchema } from '@/lib/validation';

/**
 * Registers a new user account and sets the httpOnly session cookie.
 *
 * @param request HTTP POST request with email, password, and displayName JSON.
 * @returns 201 with userId on success, or 409/422/429 JSON error.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`register:${ip}`, AUTH_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return apiError(429, 'RATE_LIMITED', `Terlalu banyak percobaan. Coba lagi dalam ${rate.retryAfterSec} detik.`);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(422, 'INVALID_INPUT', 'Body JSON tidak valid');
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message ?? 'Input tidak valid');
  }

  const { email, password, displayName } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return apiError(409, 'EMAIL_USED', 'Email sudah terdaftar');
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { email, passwordHash, displayName },
    select: { id: true, email: true, displayName: true, sessionVersion: true },
  });

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    sessionVersion: user.sessionVersion,
  });

  const response = NextResponse.json({ userId: user.id }, { status: 201 });
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
