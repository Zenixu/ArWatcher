import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';

/**
 * Branded catch-all 404 for unmatched routes, so a typo lands on a useful screen
 * instead of the bare Next.js not-found page.
 *
 * @returns Full-screen notice with dashboard and landing links.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-void)] px-4 py-10 text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-6 text-center">
        <div className="flex justify-center">
          <Logo markClassName="h-7" wordmarkClassName="text-sm" />
        </div>
        <p className="mt-4 text-4xl font-extrabold tracking-tight">404</p>
        <h1 className="mt-2 text-xl font-extrabold tracking-tight">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          Alamat ini tidak ada. Kalau kamu mencari room, buka dashboard lalu masukkan kode 6 karakter
          atau pilih room publik.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
          >
            Ke Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold hover:border-[var(--line-strong)]"
          >
            Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
