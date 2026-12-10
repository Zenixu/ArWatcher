import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/ui/Logo';

export type LegalSection = {
  heading: string;
  body: ReactNode;
};

/**
 * Shared shell for the public legal pages (/privasi, /syarat).
 * Flat landing style: no glass, no gradient, red accent only for links.
 *
 * @param title Page heading, e.g. "Kebijakan Privasi".
 * @param updated Human-readable last-updated date.
 * @param intro Lead paragraph under the heading.
 * @param sections Ordered content sections.
 * @returns Rendered legal page.
 */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--line-strong)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="ArWatcher" className="inline-flex">
            <Logo markClassName="h-7" wordmarkClassName="text-base" />
          </Link>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/privasi" className="text-secondary transition-colors hover:text-[var(--text-primary)]">
              Privasi
            </Link>
            <Link href="/syarat" className="text-secondary transition-colors hover:text-[var(--text-primary)]">
              Syarat
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-lg bg-[var(--moment)] px-4 font-bold text-white hover:bg-[var(--moment-strong)]"
            >
              Masuk
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mono mt-3 text-xs text-muted">Terakhir diperbarui: {updated}</p>
        <p className="mt-6 leading-relaxed text-secondary">{intro}</p>

        {sections.map((section) => (
          <section key={section.heading} className="mt-10">
            <h2 className="text-xl font-extrabold tracking-tight">{section.heading}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-secondary">{section.body}</div>
          </section>
        ))}
      </main>

      <footer className="border-t border-[var(--line-strong)]">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>ArWatcher · Watch &amp; Discuss</span>
          <span>
            Kontak:{' '}
            <a href="mailto:aruthtale@gmail.com" className="font-semibold text-[var(--moment-text)] hover:underline">
              aruthtale@gmail.com
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
