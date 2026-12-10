import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import {
  exchangeGoogleCode,
  fetchGoogleProfile,
  getGoogleConfig,
  OAUTH_STATE_COOKIE,
  resolveAppOrigin,
  verifyOAuthState,
} from '@/lib/auth/google-oauth';
import { getSessionCookieOptions, signSessionToken } from '@/lib/auth/session';

/**
 * Completes Google OAuth: validates state, exchanges the code, links or creates the user,
 * then issues the normal session cookie.
 *
 * @param request Callback request from Google with `code` and `state` query params.
 * @returns Redirect to the stored path on success, or /login with an error code.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  // Behind the tunnel the request origin is localhost, so build redirects from the public URL.
  const origin = resolveAppOrigin(url.origin);
  const fail = (reason: string) => NextResponse.redirect(`${origin}/login?error=${reason}`);

  const config = getGoogleConfig(origin);
  if (!config) return fail('google_not_configured');

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookieState = (await cookies()).get(OAUTH_STATE_COOKIE)?.value;
  if (!code || !state || !cookieState || state !== cookieState) return fail('google_state');

  const verified = await verifyOAuthState(state);
  if (!verified) return fail('google_state');

  const tokens = await exchangeGoogleCode(config, code);
  if (!tokens) return fail('google_token');

  const profile = await fetchGoogleProfile(tokens.accessToken);
  if (!profile) return fail('google_profile');

  // Same email may already have a password account: link it instead of creating a duplicate.
  const existing = await prisma.user.findUnique({
    where: { googleId: profile.googleId },
    select: { id: true, email: true, displayName: true, sessionVersion: true },
  });
  const byEmail = existing
    ? null
    : await prisma.user.findUnique({
        where: { email: profile.email },
        select: { id: true, email: true, displayName: true, sessionVersion: true },
      });
  const user =
    existing ??
    (byEmail
      ? await prisma.user.update({
          where: { id: byEmail.id },
          data: { googleId: profile.googleId },
          select: { id: true, email: true, displayName: true, sessionVersion: true },
        })
      : await prisma.user.create({
          data: { email: profile.email, displayName: profile.name, googleId: profile.googleId },
          select: { id: true, email: true, displayName: true, sessionVersion: true },
        }));

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    sessionVersion: user.sessionVersion,
  });

  const response = NextResponse.redirect(`${origin}${verified.next}`);
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  response.cookies.delete({ name: OAUTH_STATE_COOKIE, path: '/api/auth/google' });
  return response;
}
