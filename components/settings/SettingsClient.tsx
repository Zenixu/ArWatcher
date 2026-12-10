'use client';

import { ArrowLeft, Check, Loader2, LogOut, Palette, Save, Shield, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Logo } from '@/components/ui/Logo';
import {
  DEFAULT_USER_PREFERENCES,
  type UserPreferences,
} from '@/lib/room/validation';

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
  document.documentElement.dataset.theme = preferences.theme;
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

  /** Updates one preference and previews it before the save request. */
  function updatePreferences(patch: Partial<UserPreferences>) {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    applyDisplayPreferences(next);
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
    <div className="min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 border-b border-[var(--line-strong)] bg-[var(--bg-void)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard" aria-label="ArWatcher" className="inline-flex">
            <Logo />
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] px-3 text-sm font-semibold transition-colors hover:border-[var(--moment)]/60 focus-visible:ring-2 focus-visible:ring-[var(--sync)] focus-visible:outline-none"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <header>
          <p className="mono text-[11px] font-semibold tracking-[0.24em] text-[var(--text-muted)] uppercase">
            Akun
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Pengaturan</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Kelola profil, tampilan, dan keamanan akunmu.
          </p>
        </header>

        <div className="mt-8 grid gap-6 lg:grid-cols-[210px_1fr] lg:items-start">
          <nav
            aria-label="Bagian pengaturan"
            className="grid grid-cols-3 gap-1 lg:sticky lg:top-24 lg:flex lg:flex-col"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setMessage(null);
                    setError(null);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[var(--sync)] focus-visible:outline-none sm:text-sm lg:w-full lg:justify-start lg:gap-2 lg:px-3 ${
                    active
                      ? 'bg-[var(--moment-soft)] text-[var(--moment-text)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="min-w-0 space-y-5">
            {error && <p role="alert" className="status-banner status-banner-danger">{error}</p>}
            {message && <p role="status" className="status-banner status-banner-success">{message}</p>}

            {tab === 'profile' && (
              <Panel title="Profil" description="Nama ini yang dilihat peserta lain di dalam room.">
                <div className="flex items-center gap-3 border-b border-[var(--line-subtle)] pb-4">
                  <span
                    aria-hidden="true"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--bg-surface)] text-lg font-bold"
                  >
                    {(displayName.trim().charAt(0) || '?').toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{displayName || 'Tanpa nama'}</p>
                    <p className="truncate text-xs text-[var(--text-muted)]">{profile?.user.email ?? 'Memuat…'}</p>
                  </div>
                </div>
                <form onSubmit={saveProfile} className="pt-4">
                  <label htmlFor="display-name" className="text-sm font-semibold">
                    Nama tampilan
                  </label>
                  <input
                    id="display-name"
                    value={displayName}
                    maxLength={40}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="field-base mt-1.5"
                  />
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    2–40 karakter. Bisa diubah kapan saja.
                  </p>

                  <div className="mt-4 border-t border-[var(--line-subtle)] pt-4">
                    <p className="text-sm font-semibold">Email</p>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{profile?.user.email ?? 'Memuat…'}</p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Email dipakai untuk masuk dan tidak bisa diubah.
                    </p>
                  </div>

                  <div className="mt-5">
                    <button
                      type="submit"
                      disabled={busy || !profile || displayName.trim().length < 2}
                      className="btn-base btn-primary"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Save className="h-4 w-4" aria-hidden="true" />
                      )}
                      Simpan profil
                    </button>
                  </div>
                </form>
              </Panel>
            )}

            {tab === 'display' && (
              <>
                <Panel title="Tema" description="Pilih tampilan yang paling nyaman untuk matamu.">
                  <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
                    {(['dark', 'light'] as const).map((value) => {
                      const selected = preferences.theme === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => updatePreferences({ theme: value })}
                          className={`rounded-lg border p-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[var(--sync)] focus-visible:outline-none ${
                            selected
                              ? 'border-[var(--moment)] bg-[var(--moment-soft)]'
                              : 'border-[var(--line-strong)] hover:border-[var(--text-muted)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-14 w-full flex-col justify-end gap-1 rounded-md border p-2 ${
                              value === 'dark'
                                ? 'border-[#2b2f36] bg-[#0c0d10]'
                                : 'border-[#e0dcd3] bg-[#f7f5f0]'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-10 rounded-full ${value === 'dark' ? 'bg-[#f5f3ee]' : 'bg-[#17181a]'}`}
                            />
                            <span
                              className={`h-1.5 w-6 rounded-full ${value === 'dark' ? 'bg-[#9aa1ad]' : 'bg-[#62676f]'}`}
                            />
                          </span>
                          <span className="mt-2 flex items-center justify-between text-sm font-semibold">
                            {value === 'dark' ? 'Gelap' : 'Terang'}
                            {selected && <Check className="h-4 w-4 text-[var(--moment-text)]" aria-hidden="true" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    Area video selalu gelap di kedua tema. Gelap dipakai sebagai default.
                  </p>
                </Panel>

                <Panel title="Teks dan subtitle" description="Berlaku di seluruh aplikasi dan di dalam room.">
                  <SettingRow label="Ukuran teks" hint="Memperbesar semua tulisan.">
                    <Segmented
                      label="Ukuran teks"
                      value={preferences.textScale}
                      options={[
                        { value: 100, label: 'Normal' },
                        { value: 110, label: 'Besar' },
                        { value: 120, label: 'Ekstra' },
                      ]}
                      onChange={(textScale) => updatePreferences({ textScale })}
                    />
                  </SettingRow>
                  <SettingRow label="Ukuran subtitle" hint="Teks terjemahan di atas video.">
                    <Segmented
                      label="Ukuran subtitle"
                      value={preferences.subtitleSize}
                      options={[
                        { value: 14, label: 'Kecil' },
                        { value: 18, label: 'Sedang' },
                        { value: 22, label: 'Besar' },
                      ]}
                      onChange={(subtitleSize) => updatePreferences({ subtitleSize })}
                    />
                  </SettingRow>
                  <SettingRow label="Kurangi animasi" hint="Matikan transisi dan gerakan dekoratif.">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={preferences.reduceMotion}
                      aria-label="Kurangi animasi"
                      onClick={() => updatePreferences({ reduceMotion: !preferences.reduceMotion })}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:ring-[var(--sync)] focus-visible:outline-none ${
                        preferences.reduceMotion
                          ? 'border-[var(--moment)] bg-[var(--moment)]'
                          : 'border-[var(--line-strong)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                          preferences.reduceMotion ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </SettingRow>
                </Panel>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[var(--text-muted)]">
                    Perubahan langsung terlihat. Simpan agar tetap dipakai saat masuk lagi.
                  </p>
                  <button
                    type="button"
                    onClick={() => void savePreferences()}
                    disabled={busy}
                    className="btn-base btn-primary"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    )}
                    Simpan tampilan
                  </button>
                </div>
              </>
            )}

            {tab === 'security' && (
              <>
                <Panel title="Ubah password" description="Setelah diganti, sesi lain otomatis keluar.">
                  <form onSubmit={changePassword} className="space-y-4">
                    <div>
                      <label htmlFor="current-password" className="text-sm font-semibold">
                        Password lama
                      </label>
                      <input
                        id="current-password"
                        type="password"
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                        className="field-base mt-1.5"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-password" className="text-sm font-semibold">
                        Password baru
                      </label>
                      <input
                        id="new-password"
                        type="password"
                        minLength={8}
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        className="field-base mt-1.5"
                      />
                      <p className="mt-1 text-xs text-[var(--text-muted)]">Minimal 8 karakter.</p>
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !currentPassword || newPassword.length < 8}
                      className="btn-base btn-primary"
                    >
                      Ganti password
                    </button>
                  </form>
                </Panel>

                <Panel title="Sesi" description="Keluar dari semua perangkat yang masih memakai akun ini.">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-[42ch] text-sm text-[var(--text-secondary)]">
                      Kamu akan keluar dari browser ini juga dan perlu masuk lagi.
                    </p>
                    <button
                      type="button"
                      onClick={() => void logoutEverywhere()}
                      disabled={busy}
                      className="btn-base btn-danger"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Keluar dari semua perangkat
                    </button>
                  </div>
                </Panel>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

/** Bordered settings section with a title and a short explanation. */
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)]">
      <header className="border-b border-[var(--line-subtle)] px-4 py-3.5 sm:px-5">
        <h2 className="text-base font-bold">{title}</h2>
        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{description}</p>
      </header>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

/** Label plus hint on the left, control on the right; stacks on narrow screens. */
function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-[var(--line-subtle)] py-4 first:pt-0 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

type SegmentedProps<T extends number> = {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
};

/** Compact segmented choice; native buttons keep keyboard and touch working. */
function Segmented<T extends number>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border border-[var(--line-strong)] bg-[var(--bg-void)] p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`min-h-11 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[var(--sync)] focus-visible:outline-none ${
              active
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
