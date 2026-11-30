import Link from 'next/link';

const STEPS = [
  {
    title: 'Buat atau gabung room',
    body: 'Host membuat room privat berisi enam karakter. Peserta masuk cukup dengan kode yang dibagikan.',
  },
  {
    title: 'Ikuti satu timeline',
    body: 'Host mengatur play, pause, dan seek. Semua peserta mengikuti posisi video yang sama.',
  },
  {
    title: 'Simpan momen penting',
    body: 'Tandai detik yang perlu dibahas, lalu ekspor catatan sesi ke Markdown atau JSON.',
  },
];

/**
 * Public landing page. Explains the product before asking visitors to sign in.
 *
 * @returns Rendered landing page with navigation and product explanation.
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="glass-strong sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-baseline gap-2.5 text-white">
            <span className="font-mono text-sm font-bold text-moment">AW/</span>
            <span className="text-base font-bold tracking-tight">ArWatcher</span>
          </Link>
          <nav aria-label="Autentikasi" className="flex items-center gap-1">
            <Link
              href="/login"
              className="btn-base min-w-20 text-secondary hover:text-white"
            >
              Masuk
            </Link>
            <Link href="/login?mode=register" className="btn-base btn-primary px-4">
              Daftar
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-12 sm:px-6 sm:pt-24">
          <h1 className="max-w-4xl text-[2rem] leading-[1.2] font-bold tracking-[-0.03em] text-white sm:text-[2.5rem]">
            Satu layar. Semua mengikuti.
            <span className="block text-moment">Momen penting tetap tercatat.</span>
          </h1>
          <p className="mt-6 max-w-[68ch] text-sm leading-relaxed text-secondary sm:text-base">
            ArWatcher adalah room privat berisi enam karakter untuk nonton bersama. Host mengatur play,
            pause, dan seek. Peserta mengikuti timeline yang sama, berdiskusi, lalu menandai detik yang
            ingin dibahas.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className="btn-base btn-primary px-5">
              Buat room pertama
            </Link>
            <Link href="/login?next=/room/DEMK42" className="btn-base btn-secondary px-5">
              Coba room demo
            </Link>
          </div>
        </section>

        <section aria-label="Tampilan pemutar" className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="glass-panel rounded-[20px] p-4 sm:p-5">
            <div className="media-surface relative aspect-video overflow-hidden rounded-2xl">
              <video
                src="/demo/sample.mp4"
                autoPlay
                muted
                loop
                playsInline
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-30 motion-reduce:hidden"
              />
              <div className="absolute inset-0 bg-[#02050b]/45" />
              <div className="absolute top-5 left-5 flex flex-wrap items-center gap-3">
                <span className="mono text-[11px] font-semibold tracking-[0.18em] text-secondary uppercase">
                  Room DEMK42
                </span>
                <span className="chip chip-success">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                  Sedang diputar
                </span>
              </div>
              <div className="absolute right-5 bottom-18 left-5 sm:bottom-20">
                <p className="text-sm font-medium text-white sm:text-base">
                  “Berhenti di sini. Ini yang mau kita bahas.”
                </p>
              </div>
              <div className="absolute right-5 bottom-5 left-5">
                <div className="relative h-1 rounded-full bg-white/15">
                  <div className="h-1 rounded-full bg-moment" style={{ width: '46%' }} />
                  <span className="absolute top-1/2 left-[18%] h-3 w-0.5 -translate-y-1/2 bg-slate-300" />
                  <span className="absolute top-1/2 left-[73%] h-3 w-0.5 -translate-y-1/2 bg-slate-300" />
                  <span className="timeline-marker absolute top-1/2 left-[46%] h-3 w-3 -translate-y-1/2 rounded-full bg-moment" />
                </div>
                <div className="mono mt-2 flex justify-between text-[11px] text-muted">
                  <span>12:41 · Tandai Momen</span>
                  <span>24:08</span>
                </div>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">
            Ilustrasi timeline bersama. Video asli diputar di dalam room, bukan di halaman ini.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold text-white sm:text-2xl">Cara kerjanya</h2>
            <span className="text-xs text-muted">Tanpa ekstensi browser</span>
          </div>
          <div className="mt-8 border-y border-[var(--line-subtle)]">
            {STEPS.map((step, index) => (
              <div
                key={step.title}
                className="grid gap-2 border-b border-[var(--line-subtle)] py-6 last:border-b-0 sm:grid-cols-[3rem_1fr]"
              >
                <span className="mono text-xs text-moment">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="text-base font-semibold text-white">{step.title}</h3>
                  <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-secondary">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-[var(--line-subtle)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-12 sm:flex-row sm:items-end sm:justify-between sm:px-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Satu kode room untuk semua orang.
              </h2>
              <p className="mt-2 text-sm text-secondary">Masuk, bagikan kode, lalu mulai nonton bareng.</p>
            </div>
            <Link href="/login" className="btn-base btn-primary self-start px-5 sm:self-auto">
              Masuk ke ArWatcher
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line-subtle)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>ArWatcher · Watch &amp; Discuss</span>
          <span>Gunakan sumber video yang legal dan memiliki izin penayangan.</span>
        </div>
      </footer>
    </div>
  );
}
