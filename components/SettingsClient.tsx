'use client';

import { ArrowLeft, Check, Loader2, LogOut, Palette, Save, Shield, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  DEFAULT_USER_PREFERENCES,
  type UserPreferences,
} from '@/lib/validation';

type SettingsTab = 'profile' | 'display' | 'security';

type ProfileResponse = {
  user: { id: string; email: string; displayName: string; createdAt: string };
  preferences: UserPreferences;
};

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof UserRound }> = [
  { id: 'profile', label: 'Profil', icon: UserRound },
  { id: 'display', label: 'Tampilan', icon: Palette },
  { id: 'security', label: 'Keamanan', icon: Shield },
];

/**
 * Applies display preferences to the document and caches them for the next page load.
 *
 * @param preferences Values chosen by the user.
 */
export function applyDisplayPreferences(preferences: UserPreferences) {
  document.documentElement.style.fontSize = `${preferences.textScale}%`;
  document.documentElement.dataset.reduceMotion = String(preferences.reduceMotion);
  document.documentElement.style.setProperty('--subtitle-size', `${preferences.subtitleSize}px`);
  localStorage.setItem('arwatcher-preferences', JSON.stringify(preferences));
}

/**
 * Profile, appearance, and account security settings screen.
 *
 * @returns Rendered settings page with tabbed forms.
 */
export function SettingsClient() {
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [displayName, setDisplayName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/user/settings')
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as ProfileResponse | null;
        if (!response.ok || !data) throw new Error('Gagal memuat pengaturan');
        if (cancelled) return;
        setProfile(data);
        setDisplayName(data.user.displayName);
        setPreferences(data.preferences);
        applyDisplayPreferences(data.preferences);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Gagal memuat pengaturan');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch('/api/user/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName }),
      });
      const data = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) throw new Error(data?.error?.message || 'Gagal menyimpan profil');
      setMessage('Profil tersimpan.');
      setProfile((prev) => (prev ? { ...prev, user: { ...prev.user, displayName } } : prev));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menyimpan profil');
    } finally {
      setBusy(false);
    }
  }

  async function savePreferences() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch('/api/user/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences }),
      });
      const data = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) throw new Error(data?.error?.message || 'Gagal menyimpan tampilan');
      applyDisplayPreferences(preferences);
      setMessage('Tampilan tersimpan.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menyimpan tampilan');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch('/api/user/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) throw new Error(data?.error?.message || 'Gagal mengganti password');
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Password berubah. Sesi lain sudah dicabut.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal mengganti password');
    } finally {
      setBusy(false);
    }
  }

  async function logoutEverywhere() {
    if (!window.confirm('Keluar dari semua perangkat? Sesi lain akan langsung dicabut.')) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/user/logout-all', { method: 'POST' });
      if (!response.ok) throw new Error('Gagal mencabut sesi');
      router.replace('/login');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal mencabut sesi');
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <Link
        href="/dashboard"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm text-slate-300 transition-colors hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Beranda
      </Link>

      <header className="mt-6">
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Pengaturan Akun</h1>
        <p className="mt-1 text-sm text-slate-400">Profil, tampilan, dan keamanan sesi Anda.</p>
      </header>

      <nav aria-label="Bagian pengaturan" className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setMessage(null);
              setError(null);
            }}
            aria-current={tab === id ? 'page' : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              tab === id
                ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          {message}
        </p>
      )}

      <section className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        {tab === 'profile' && (
          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <label htmlFor="display-name" className="text-sm font-medium text-slate-200">Nama tampilan</label>
              <input
                id="display-name"
                value={displayName}
                maxLength={40}
                onChange={(event) => setDisplayName(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              />
            </div>
            <div>
              <span className="text-sm font-medium text-slate-200">Email</span>
              <p className="mt-1.5 min-h-11 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-3 text-sm text-slate-400">
                {profile?.user.email ?? 'Memuat…'}
              </p>
            </div>
            <button
              type="submit"
              disabled={busy || !profile || displayName.trim().length < 2}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              Simpan profil
            </button>
          </form>
        )}

        {tab === 'display' && (
          <div className="space-y-5">
            <PreferenceSelect
              label="Ukuran teks"
              value={preferences.textScale}
              options={[{ value: 100, label: 'Normal' }, { value: 110, label: 'Besar' }, { value: 120, label: 'Sangat besar' }]}
              onChange={(textScale) => setPreferences((prev) => ({ ...prev, textScale }))}
            />
            <PreferenceSelect
              label="Ukuran subtitle"
              value={preferences.subtitleSize}
              options={[{ value: 14, label: 'Kecil' }, { value: 18, label: 'Sedang' }, { value: 22, label: 'Besar' }]}
              onChange={(subtitleSize) => setPreferences((prev) => ({ ...prev, subtitleSize }))}
            />
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-200">
              Kurangi animasi
              <input
                type="checkbox"
                checked={preferences.reduceMotion}
                onChange={(event) => setPreferences((prev) => ({ ...prev, reduceMotion: event.target.checked }))}
                className="h-5 w-5 accent-amber-400"
              />
            </label>
            <button
              type="button"
              onClick={() => void savePreferences()}
              disabled={busy}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
              Simpan tampilan
            </button>
          </div>
        )}

        {tab === 'security' && (
          <div className="space-y-6">
            <form onSubmit={changePassword} className="space-y-4">
              <div>
                <label htmlFor="current-password" className="text-sm font-medium text-slate-200">Password lama</label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                />
              </div>
              <div>
                <label htmlFor="new-password" className="text-sm font-medium text-slate-200">Password baru</label>
                <input
                  id="new-password"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !currentPassword || newPassword.length < 8}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-60"
              >
                Ganti password
              </button>
            </form>

            <div className="border-t border-slate-800 pt-5">
              <h2 className="text-sm font-semibold text-white">Sesi aktif</h2>
              <p className="mt-1 text-xs text-slate-400">Cabut semua sesi, termasuk browser ini.</p>
              <button
                type="button"
                onClick={() => void logoutEverywhere()}
                disabled={busy}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-500/50 px-4 text-sm font-medium text-rose-200 transition-colors hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Keluar dari semua perangkat
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

type PreferenceSelectProps<T extends number> = {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
};

/**
 * Renders a labeled choice group with a native select for reliable keyboard and touch input.
 *
 * @param label Field label.
 * @param value Currently selected numeric value.
 * @param options Allowed values and their labels.
 * @param onChange Called when the user picks another value.
 * @returns Rendered select field.
 */
function PreferenceSelect<T extends number>({ label, value, options, onChange }: PreferenceSelectProps<T>) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-200">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value) as T)}
        className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}
