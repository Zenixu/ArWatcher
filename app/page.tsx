import Link from 'next/link';

const FEATURES = [
  {
    number: '01',
    title: 'Kontrol tetap di host',
    body: 'Host memegang play, pause, dan seek. Peserta mengikuti timeline yang sama tanpa bisa mengubah posisi bersama.',
  },
  {
    number: '02',
    title: 'Masuk cukup dengan kode',
    body: 'Buat room privat berisi enam karakter, bagikan kodenya, lalu semua orang masuk ke sesi yang sama.',
  },
  {
    number: '03',
    title: 'Moment jadi catatan',
    body: 'Tandai Momen menyimpan detik penting beserta catatan. Ekspor hasilnya ke Markdown atau JSON setelah sesi selesai.',
  },
];

/**
 * Public landing page: explains the product before asking anyone to sign in.
 *
 * @returns Rendered landing page with navigation and product explanation.
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100">
      <header className="border-b border-slate-800/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-baseline gap-2 text-white">
            <span className="font-mono text-sm font-semibold text-amber-400">AW/</span>
            <span className="text-lg font-semibold tracking-tight">ArWatcher</span>
          </Link>
          <nav aria-label="Autentikasi" className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Masuk
            </Link>
            <Link
              href="/login?mode=register"
              className="inline-flex min-h-11 items-center rounded-xl bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              Daftar
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-14 sm:pt-24">
          <p className="font-mono text-[11px] font-semibold tracking-[0.24em] text-amber-400 uppercase">
            Room privat untuk nonton bareng
          </p>
          <h1 className="mt-5 max-w-4xl text-4xl leading-[1.08] font-semibold tracking-tight text-white sm:text-6xl">
            Satu layar. Semua mengikuti. Momen penting tetap tercatat.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            ArWatcher adalah room berisi enam karakter untuk menonton bersama. Host mengatur play, pause, dan
            seek. Peserta mengikuti timeline yang sama, berdiskusi di chat, lalu menandai detik yang ingin
            dibahas.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-xl bg-amber-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              Buat room pertama
            </Link>
            <Link
              href="/login?next=/room/DEMK42"
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-700 px-5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Coba room demo
            </Link>
          </div>
        </section>

        <section aria-label="Tampilan pemutar" className="mx-auto max-w-6xl px-4">
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-slate-800 bg-[#0b0f17]">
            <video
              src="/demo/sample.mp4"
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-40 motion-reduce:hidden"
            />
            <div className="absolute inset-0 bg-slate-950/40" />
            <div className="absolute top-5 left-5 flex items-center gap-2 font-mono text-[11px] tracking-widest text-slate-300 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
              Room DEMK42 · Playing
            </div>
            <div className="absolute top-5 right-5 font-mono text-[11px] tracking-widest text-slate-500 uppercase">
              Host sync
            </div>

            <div className="absolute inset-x-5 bottom-6">
              <p className="mb-3 text-sm text-slate-300">“Berhenti di sini. Ini yang mau kita bahas.”</p>
              <div className="relative h-px bg-slate-700">
                <div className="h-px w-[46%] bg-amber-400" />
                <span className="absolute top-[-5px] left-[46%] h-3 w-3 rounded-full bg-amber-400" />
                <span className="absolute top-[-4px] left-[18%] h-2 w-px bg-slate-400" />
                <span className="absolute top-[-4px] left-[73%] h-2 w-px bg-slate-400" />
              </div>
              <div className="mt-3 flex justify-between font-mono text-[11px] text-slate-500">
                <span>12:41 · Tandai Momen</span>
                <span>24:08</span>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Ilustrasi timeline bersama. Video asli diputar di dalam room, bukan di halaman ini.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold text-white sm:text-2xl">Cara kerjanya</h2>
            <span className="font-mono text-[11px] tracking-widest text-slate-500 uppercase">Tanpa ribet</span>
          </div>
          <div className="mt-8 border-y border-slate-800">
            {FEATURES.map((feature) => (
              <div key={feature.number} className="grid gap-2 border-b border-slate-800 py-6 last:border-b-0 sm:grid-cols-[3rem_1fr]">
                <span className="font-mono text-xs text-amber-400">{feature.number}</span>
                <div>
                  <h3 className="text-base font-semibold text-white">{feature.title}</h3>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-slate-800">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-12 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] tracking-widest text-amber-400 uppercase">Mulai sekarang</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
                Satu kode room untuk semua orang.
              </h2>
            </div>
            <Link
              href="/login"
              className="inline-flex min-h-11 shrink-0 items-center self-start rounded-xl bg-amber-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:self-auto"
            >
              Masuk ke ArWatcher
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:justify-between">
          <span>ArWatcher · Watch &amp; Discuss</span>
          <span>Gunakan sumber video yang legal dan memiliki izin penayangan.</span>
        </div>
      </footer>
    </div>
  );
}
