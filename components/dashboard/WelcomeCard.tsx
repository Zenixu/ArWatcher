'use client';

import { Clapperboard, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { welcomeStorageKey } from '@/lib/tutorial/room-tutorial';

type WelcomeCardProps = {
  userId: string;
  displayName: string;
};

/**
 * One-time greeting on the dashboard for new users. Deliberately short: the
 * real guidance happens later, one hint at a time inside the room. Once
 * dismissed it never shows again for this user (localStorage marker).
 */
export function WelcomeCard({ userId, displayName }: WelcomeCardProps) {
  const storageKey = welcomeStorageKey(userId);
  const [dismissedNow, setDismissedNow] = useState(false);
  // Stable subscribe/snapshot: inline closures resubscribe on every render.
  // Server snapshot is "dismissed" so SSR renders nothing; after hydration
  // the client snapshot decides. A brand-new account has no marker, so the
  // card always appears on its first dashboard visit.
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener('storage', onChange);
    return () => window.removeEventListener('storage', onChange);
  }, []);
  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(storageKey) === 'dismissed';
    } catch {
      return false;
    }
  }, [storageKey]);
  const dismissedBefore = useSyncExternalStore(subscribe, getSnapshot, () => true);

  if (dismissedBefore || dismissedNow) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(storageKey, 'dismissed');
    } catch {
      // Storage unavailable: the card simply returns next visit.
    }
    setDismissedNow(true);
  };

  return (
    <section
      aria-label="Sambutan pengguna baru"
      className="rise relative rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Tutup sambutan"
        className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="flex items-start gap-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--moment)] text-white">
          <Clapperboard className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 pr-10">
          <h2 className="text-lg font-extrabold tracking-tight break-words">
            Selamat datang di ArWatcher, {displayName.split(' ')[0]}.
          </h2>
          <p className="mt-1 max-w-[68ch] text-sm leading-relaxed text-[var(--text-secondary)]">
            Di sini kamu nonton video bareng teman dalam satu room dan semua layarnya sinkron.
            Mulai dengan membuat room sendiri, atau gabung pakai kode enam karakter dari host.
            Nanti di dalam room akan ada petunjuk singkat satu-satu untuk tombol-tombol pentingnya,
            jadi tidak perlu menghafal apa pun sekarang.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
            >
              Mengerti, mulai
            </button>
            <Link
              href="/panduan"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-void)] px-4 text-sm font-bold text-[var(--text-primary)]"
            >
              Baca panduan lengkap
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
