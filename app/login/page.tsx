'use client';

import { ArrowLeft, Film, Loader2, LogIn, ShieldCheck, Sparkles, UserPlus, Users } from 'lucide-react';
import { motion } from 'motion/react';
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

/**
 * Placeholder for a future OAuth provider. Disabled so the UI never claims working social login.
 *
 * @param label Provider name shown on the button.
 * @param icon Provider SVG mark.
 */
function SocialProviderButton({ label, icon }: { label: string; icon: ReactNode }) {
  return (
    <button
      type="button"
      disabled
      title="Segera hadir"
      className="flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 text-sm font-medium text-slate-500"
    >
      {icon}
      {label}
    </button>
  );
}

/**
 * Login and registration form. Keeps the existing REST flow and demo-account shortcuts.
 *
 * @returns Rendered authentication screen.
 */
function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

      router.push(nextPath.startsWith('/') ? nextPath : '/');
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
    <main className="min-h-screen bg-[#090b10] px-4 py-8 text-slate-100 sm:px-6">
      <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <section className="hidden lg:block">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold tracking-wider text-amber-300">
            NONTON BARENG • SINKRON
          </div>
          <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-white">
            Satu layar, satu momen, bareng siapa saja.
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-400">
            Host mengontrol play, pause, dan seek. Peserta mengikuti tanpa drift, lalu menandai detik
            penting untuk dibahas bersama.
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <p className="text-sm text-slate-300">Masuk room privat cukup dengan kode 6 karakter.</p>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <p className="text-sm text-slate-300">Hanya host yang bisa mengontrol playback.</p>
            </div>
            <div className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <p className="text-sm text-slate-300">Tandai Momen mengubah sesi nonton jadi catatan belajar.</p>
            </div>
          </div>
        </section>

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6 shadow-2xl sm:p-8"
        >
          <Link
            href="/"
            className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm text-slate-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke beranda
          </Link>

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Film className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">Masuk ke ArWatcher</h2>
              <p className="text-sm text-slate-400">Akun dipakai untuk buat atau gabung room privat.</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1" aria-label="Mode autentikasi">
            <button
              type="button"
              aria-pressed={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                mode === 'login' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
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
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                mode === 'register' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Daftar
            </button>
          </div>

          <div className="mt-6">
            <SocialProviderButton label="Google" icon={<GoogleIcon />} />
            <p className="mt-2 text-center text-xs text-slate-500">
              Login dengan Google segera tersedia.
            </p>
          </div>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-800" />
            <span className="text-xs font-medium tracking-wide text-slate-500">ATAU PAKAI EMAIL</span>
            <span className="h-px flex-1 bg-slate-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="displayName" className="mb-1.5 block text-sm font-medium text-slate-200">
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
                  className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white placeholder:text-slate-500 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-200">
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
                className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white placeholder:text-slate-500 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-200">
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
                className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white placeholder:text-slate-500 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              />
            </div>

            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-sm text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {mode === 'login' ? 'Masuk ke Akun' : 'Buat Akun Baru'}
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="text-xs font-semibold tracking-wide text-slate-400">COBA AKUN DEMO</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('host')}
                className="min-h-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-200 transition-colors hover:border-amber-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                Isi Host Demo
              </button>
              <button
                type="button"
                onClick={() => fillDemoAccount('guest')}
                className="min-h-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-200 transition-colors hover:border-amber-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                Isi Guest Demo
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">Kata sandi: ArWatcherDemo2026!</p>
          </div>
        </motion.section>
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
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
          Memuat halaman autentikasi...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
