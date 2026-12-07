import { NextResponse } from 'next/server';
import {
  buildGoogleAuthUrl,
  getGoogleConfig,
  OAUTH_STATE_COOKIE,
  safeNextPath,
  signOAuthState,
} from '@/lib/google-oauth';

const OAUTH_STATE_MAX_AGE = 600;

/**
 * Starts Google OAuth: signs the post-login path into a state cookie and redirects to Google.
 *
 * @param request GET request with an optional local `next` path.
 * @returns Redirect to Google consent, or back to /login when OAuth is not configured.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const config = getGoogleConfig(url.origin);
  if (!config) {
    return NextResponse.redirect(`${url.origin}/login?error=google_not_configured`);
  }

  const next = safeNextPath(url.searchParams.get('next'));
  const state = await signOAuthState(next);
  const response = NextResponse.redirect(buildGoogleAuthUrl(config, state));
  // httpOnly state cookie binds the callback to this browser and blocks login CSRF.
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/google',
    maxAge: OAUTH_STATE_MAX_AGE,
  });
  return response;
}
