import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/shared/constants';

/**
 * Clears the httpOnly session cookie to log out the current user.
 *
 * @returns 204 No Content response.
 */
export async function POST() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
