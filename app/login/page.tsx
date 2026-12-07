'use client';

import { ArrowLeft, Loader2, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent, type ReactNode } from 'react';

type AuthMode = 'login' | 'register';

/**
 * Google mark from Simple Icons. Kept inline so the login screen has no external image request.
 *
 * @returns Decorative SVG icon.
 */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

/** Human-readable reasons the OAuth callback can redirect back with. */
const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: 'Login Google belum dikonfigurasi di server.',
  google_state: 'Sesi login Google kedaluwarsa. Coba lagi.',
  google_token: 'Gagal memverifikasi akun Google. Coba lagi.',
  google_profile: 'Akun Google tidak mengirim email terverifikasi.',
};

/**
 * OAuth entry button; a plain link so the browser follows the server redirect.
 *
 * @param label Provider name shown on the button.
 * @param icon Provider SVG mark.
 * @param href Server route that starts the OAuth flow.
 */
function SocialProviderButton({ label, icon, href }: { label: string; icon: ReactNode; href: string }) {
  return (
    <a
      href={href}
      className="btn-base w-full border border-[var(--line-subtle)] bg-[var(--bg-raised)] text-white transition-colors hover:border-[var(--moment)]"
    >
      {icon}
      {label}
    </a>
  );
}

/**
 * Focused login and registration form with local demo shortcuts.
 *
 * @returns Rendered authentication screen.
 */
function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/dashboard';
  const modeParam = searchParams.get('mode');

  const [mode, setMode] = useState<AuthMode>(modeParam === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const oauthError = searchParams.get('error');
  const [error, setError] = useState<string | null>(
    oauthError ? (OAUTH_ERROR_MESSAGES[oauthError] ?? 'Login Google gagal') : null,
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login' ? { email, password } : { email, password, displayName };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;

      if (!res.ok) {
        setError(data?.error?.message || 'Autentikasi gagal');
        return;
      }

      router.push(nextPath.startsWith('/') ? nextPath : '/dashboard');
      router.refresh();
    } catch {
      setError('Gagal terhubung ke server');
    } finally {
      setLoading(false);
    }
  }

  function fillDemoAccount(role: 'host' | 'guest') {
    setMode('login');
    setError(null);
    setEmail(role === 'host' ? 'demo@arwatcher.local' : 'guest@arwatcher.local');
    setPassword('ArWatcherDemo2026!');
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-[440px]">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm text-secondary transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Beranda
        </Link>

        <header className="mt-6">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {mode === 'login' ? 'Masuk ke ArWatcher' : 'Daftar ArWatcher'}
          </h1>
          <p className="mt-2 text-sm text-secondary">
            Akun dipakai untuk membuat room atau bergabung dengan kode enam karakter.
          </p>
        </header>

        <section className="glass-strong mt-6 rounded-[20px] p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-void)] p-1" aria-label="Mode autentikasi">
            <button
              type="button"
              aria-pressed={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`btn-base ${
                mode === 'login'
                  ? 'bg-[var(--bg-raised)] text-white'
                  : 'text-secondary hover:text-white'
              }`}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Masuk
            </button>
            <button
              type="button"
              aria-pressed={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`btn-base ${
                mode === 'register'
                  ? 'bg-[var(--bg-raised)] text-white'
                  : 'text-secondary hover:text-white'
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Daftar
            </button>
          </div>

          <div className="mt-5">
            <SocialProviderButton
              label="Lanjutkan dengan Google"
              icon={<GoogleIcon />}
              href={`/api/auth/google?next=${encodeURIComponent(nextPath)}`}
            />
          </div>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-[var(--line-subtle)]" />
            <span className="text-[11px] font-medium tracking-widest text-muted uppercase">Atau email</span>
            <span className="h-px flex-1 bg-[var(--line-subtle)]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="displayName" className="mb-1.5 block text-sm font-medium text-white">
                  Nama tampilan
                </label>
                <input
                  id="displayName"
                  name="displayName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Contoh: Rani"
                  className="field-base"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-white">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@contoh.com"
                className="field-base"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-white">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={mode === 'register' ? 'Minimal 8 karakter' : 'Masukkan password'}
                className="field-base"
              />
            </div>

            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="status-banner status-banner-danger"
              >
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-base btn-primary w-full">
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {mode === 'login' ? 'Masuk ke Akun' : 'Buat Akun Baru'}
            </button>
          </form>

          <div className="mt-5 border-t border-[var(--line-subtle)] pt-4">
            <p className="text-[11px] font-semibold tracking-widest text-muted uppercase">Akun demo lokal</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('host')}
                className="btn-base btn-secondary"
              >
                Isi Host Demo
              </button>
              <button
                type="button"
                onClick={() => fillDemoAccount('guest')}
                className="btn-base btn-secondary"
              >
                Isi Guest Demo
              </button>
            </div>
            <p className="mono mt-2 text-xs text-muted">Kata sandi: ArWatcherDemo2026!</p>
          </div>

          <p className="mt-5 flex items-center gap-2 text-xs text-muted">
            <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
            Sesi disimpan dalam cookie httpOnly.
          </p>
        </section>
      </div>
    </main>
  );
}

/**
 * Suspense boundary required because the form reads useSearchParams.
 *
 * @returns Rendered login route.
 */
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-secondary">
          Memuat halaman autentikasi...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
