import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildGoogleAuthUrl,
  fetchGoogleProfile,
  getGoogleConfig,
  resolveAppOrigin,
  safeNextPath,
  signOAuthState,
  verifyOAuthState,
} from '@/lib/auth/google-oauth';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env.SESSION_SECRET = 'test-secret-0123456789';
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.GOOGLE_REDIRECT_URI;
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.unstubAllGlobals();
});

describe('google oauth helpers', () => {
  it('reads client config only when both credentials exist', () => {
    expect(getGoogleConfig('http://localhost:3000')).toBeNull();

    process.env.GOOGLE_CLIENT_ID = 'client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'client-secret';
    expect(getGoogleConfig('http://localhost:3000')).toEqual({
      clientId: 'client-id',
      clientSecret: 'client-secret',
      redirectUri: 'http://localhost:3000/api/auth/google/callback',
    });

    process.env.GOOGLE_REDIRECT_URI = 'https://example.test/callback';
    expect(getGoogleConfig('http://localhost:3000')?.redirectUri).toBe(
      'https://example.test/callback',
    );
  });

  it('only allows local redirect targets', () => {
    expect(safeNextPath('/room/ABCDEF')).toBe('/room/ABCDEF');
    expect(safeNextPath('//evil.test')).toBe('/dashboard');
    expect(safeNextPath('https://evil.test')).toBe('/dashboard');
    expect(safeNextPath(null)).toBe('/dashboard');
  });

  it('builds the consent URL with scope and state', () => {
    const url = new URL(
      buildGoogleAuthUrl(
        {
          clientId: 'client-id',
          clientSecret: 'secret',
          redirectUri: 'http://localhost:3000/api/auth/google/callback',
        },
        'state-token',
      ),
    );
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('client_id')).toBe('client-id');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('state')).toBe('state-token');
  });

  it('signs and verifies state, rejecting tampered tokens', async () => {
    const state = await signOAuthState('/room/ABCDEF');
    expect(await verifyOAuthState(state)).toEqual({ next: '/room/ABCDEF' });
    expect(await verifyOAuthState(`${state}x`)).toBeNull();
  });

  it('prefers the configured public origin over a proxied localhost origin', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://arwatcher.example.test/';
    expect(resolveAppOrigin('http://localhost:3000')).toBe('https://arwatcher.example.test');
    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(resolveAppOrigin('http://localhost:3000')).toBe('http://localhost:3000');
  });
  it('rejects Google profiles without a verified email', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ sub: '123', email: 'a@b.test', name: 'A' })),
    );
    expect(await fetchGoogleProfile('token')).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ sub: '123', email: 'A@B.test', email_verified: true, name: 'A' }),
      ),
    );
    expect(await fetchGoogleProfile('token')).toEqual({
      googleId: '123',
      email: 'a@b.test',
      name: 'A',
    });
  });
});
