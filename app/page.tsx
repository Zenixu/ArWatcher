'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Logo } from '@/components/ui/Logo';
import { motion, useScroll, useSpring } from 'motion/react';
import { Pause, Play } from 'lucide-react';

// Decorative Three.js hero background, lazy-loaded so three.js stays
// out of the first-load bundle and never blocks the hero content.
const HeroScene = dynamic(() => import('@/components/marketing/HeroScene'), { ssr: false });
const PlayRoomScene = dynamic(() => import('@/components/marketing/PlayRoomScene'), { ssr: false });

const TOTAL_SEC = 1448; // 24:08
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I

const MOMENTS = [
  { sec: 261, time: '04:21', note: 'Intro selesai, mulai pembahasan.' },
  { sec: 761, time: '12:41', note: 'Berhenti di sini. Ini yang mau kita bahas.' },
  { sec: 1056, time: '17:36', note: 'Contoh kedua, bandingkan dengan yang pertama.' },
];

const POSTERS = [
  { title: 'Big Buck Bunny', meta: 'Klip demo · 9:56', image: '/thumbs/film-bunny.webp', video: '/thumbs/bunny-loop.mp4' },
  { title: 'Sintel', meta: 'Film pendek · 14:48', image: '/thumbs/film-sintel.webp' },
  { title: 'Caminandes: Llamigos', meta: 'Film pendek · 2:30', image: '/thumbs/film-cam.webp' },
  { title: 'Elephants Dream', meta: 'Film pendek · 10:53', image: '/thumbs/film-ed.webp' },
];

const RUNDOWN = [
  {
    title: 'Selalu di detik yang sama',
    body: 'Host mengatur play, pause, dan lompat. Semua peserta ikut otomatis, tanpa perlu menekan apa pun.',
  },
  {
    title: 'Tandai Momen',
    body: 'Tandai detik penting dan tulis catatan singkat, lalu buka lagi kapan saja dari riwayat.',
  },
  {
    title: 'Chat dan reaksi',
    body: 'Ngobrol di samping video tanpa menutupi layar, dan kirim reaksi cepat tanpa menggeser tampilan.',
  },
  {
    title: 'Daftar tonton',
    body: 'Kirim link atau unggah film dari perangkat. Host mengatur urutan pemutarannya.',
  },
];

function formatTime(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const monoStyle = {
  fontFamily: 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

// Content stays visible before hydration; only a small offset animates in.
// Fading from opacity 0 leaves the landing blank on slow/dev loads and with JS off.
const reveal = {
  initial: { y: 12 },
  whileInView: { y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { type: 'spring' as const, stiffness: 120, damping: 20 },
};

/**
 * Public landing page, v4.
 * Direction: dark navy streaming-app mockup (Plus Jakarta Sans, red accent
 * only for the primary action and moment markers). No gradients, no glass,
 * no amber. The player below is a demo mock, the real video plays in a room.
 */
export default function LandingPage() {
  const router = useRouter();
  const { scrollYProgress } = useScroll();
  const scrollScaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(761);
  const [code, setCode] = useState<string[]>(['D', 'E', 'M', 'K', '4', '2']);
  const [codeError, setCodeError] = useState('');
  const [joinOpen, setJoinOpen] = useState(false);
  const codeRefs = useRef<Array<HTMLInputElement | null>>([]);
  const timelineRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPosition((prev) => {
        if (prev >= TOTAL_SEC) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  const progressPct = (position / TOTAL_SEC) * 100;

  function seekFromClientX(clientX: number) {
    const el = timelineRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setPosition(Math.round(ratio * TOTAL_SEC));
  }

  function setCodeAt(index: number, value: string) {
    const ch = value.toUpperCase().replace(/[^A-Z0-9]/g, '').split('').find((c) => CODE_CHARS.includes(c));
    setCode((prev) => {
      const next = [...prev];
      if (ch) next[index] = ch;
      return next;
    });
    if (ch && index < 5) codeRefs.current[index + 1]?.focus();
  }

  function handleCodePaste(index: number, text: string) {
    const chars = text
      .toUpperCase()
      .split('')
      .filter((c) => CODE_CHARS.includes(c))
      .slice(0, 6 - index);
    if (chars.length === 0) return;
    setCode((prev) => {
      const next = [...prev];
      chars.forEach((c, i) => {
        next[index + i] = c;
      });
      return next;
    });
    const focusIndex = Math.min(5, index + chars.length);
    codeRefs.current[focusIndex]?.focus();
  }

  function joinRoom(event: FormEvent) {
    event.preventDefault();
    const joined = code.join('');
    if (joined.length !== 6 || joined.split('').some((c) => !CODE_CHARS.includes(c))) {
      setCodeError('Kode room 6 karakter, tanpa 0/O/1/I.');
      return;
    }
    setCodeError('');
    router.push(`/login?next=/room/${joined}`);
  }

  return (
    <div
      className="min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)]"
      style={{ fontFamily: 'var(--font-jakarta), ui-sans-serif, system-ui, sans-serif' }}
    >
      <motion.div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-[var(--text-primary)]"
        style={{ scaleX: scrollScaleX }}
      />

      <header className="sticky top-0 z-40 border-b border-[var(--line-strong)] bg-[var(--bg-void)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" aria-label="ArWatcher" className="inline-flex shrink-0">
            <Logo wordmarkClassName="hidden text-base sm:inline" />
          </Link>
          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
            <a
              href="#fitur"
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Fitur
            </a>
            <Link
              href="/dashboard#room-publik"
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Room Publik
            </Link>
          </nav>
          <nav aria-label="Autentikasi" className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] px-3 text-sm font-bold whitespace-nowrap text-[var(--text-primary)] hover:border-[var(--text-muted)] sm:px-4"
            >
              Masuk
            </Link>
            <Link
              href="/login?mode=register"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--moment)] px-3 text-sm font-bold whitespace-nowrap text-white hover:bg-[var(--moment-strong)] sm:px-4"
            >
              Buat Room
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-[var(--line-strong)]">
          <div className="hero-scene pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,black_40%)] lg:[mask-image:linear-gradient(to_right,transparent,black_38%)]">
            <HeroScene />
          </div>
          <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 pt-8 pb-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:pt-12 lg:pb-16">
            <motion.div {...reveal}>
              <h1 className="max-w-[15ch] text-[2.4rem] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance sm:text-5xl lg:text-6xl">
                Bikin room, bagikan kode, nonton bareng.
              </h1>
              <p className="mt-6 max-w-[52ch] text-base leading-relaxed text-[var(--text-secondary)]">
                Buat room, bagikan kode enam karakter, lalu tonton video yang sama bersama teman.
                Saat kamu jeda atau lompat ke bagian lain, semua orang ikut di detik yang sama.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/login?mode=register"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--moment)] px-5 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
                >
                  Buat Room Gratis
                </Link>
                <button
                  type="button"
                  onClick={() => setJoinOpen((open) => !open)}
                  aria-expanded={joinOpen}
                  aria-controls="gabung-kode"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] px-5 text-sm font-bold text-[var(--text-primary)] hover:border-[var(--text-muted)]"
                >
                  Gabung Pakai Kode
                </button>
              </div>
              {joinOpen && (
                <form
                  id="gabung-kode"
                  onSubmit={joinRoom}
                  aria-label="Gabung room"
                  className="mt-4 max-w-md rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-bold">Kode room</label>
                    <span className="text-xs text-[var(--text-muted)]">Tanpa 0/O/1/I</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <div className="flex gap-1.5">
                      {code.map((ch, i) => (
                        <input
                          key={i}
                          ref={(el) => {
                            codeRefs.current[i] = el;
                          }}
                          value={ch}
                          onChange={(e) => setCodeAt(i, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Backspace' && !code[i] && i > 0) {
                              codeRefs.current[i - 1]?.focus();
                            }
                          }}
                          onPaste={(e) => {
                            e.preventDefault();
                            handleCodePaste(i, e.clipboardData.getData('text'));
                          }}
                          inputMode="text"
                          autoCapitalize="characters"
                          autoComplete="off"
                          maxLength={1}
                          aria-label={`Kode room karakter ${i + 1}`}
                          className="h-11 w-10 rounded-lg border border-[var(--line-strong)] bg-[var(--bg-void)] text-center text-base font-bold text-[var(--text-primary)] uppercase focus:border-[var(--text-primary)] focus:outline-none"
                          style={monoStyle}
                        />
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold whitespace-nowrap text-white hover:bg-[var(--moment-strong)]"
                    >
                      Gabung room
                    </button>
                  </div>
                  {codeError ? (
                    <p
                      role="alert"
                      className="mt-3 rounded-lg border border-[var(--moment)]/40 bg-[var(--moment-soft)] px-3 py-2 text-sm font-semibold"
                    >
                      {codeError}
                    </p>
                  ) : null}
                </form>
              )}
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-[var(--line-strong)] pt-6">
                <div>
                  <dt className="text-lg font-extrabold">3 GiB</dt>
                  <dd className="mt-0.5 text-xs text-[var(--text-muted)]">ukuran file maksimal</dd>
                </div>
                <div>
                  <dt className="text-lg font-extrabold">&lt; 100 ms</dt>
                  <dd className="mt-0.5 text-xs text-[var(--text-muted)]">jeda antar penonton</dd>
                </div>
                <div>
                  <dt className="text-lg font-extrabold">24 jam</dt>
                  <dd className="mt-0.5 text-xs text-[var(--text-muted)]">room tetap aktif</dd>
                </div>
              </dl>
            </motion.div>
            <motion.div {...reveal} transition={{ ...reveal.transition, delay: 0.08 }}>
              <div className="relative mx-auto w-full max-w-[520px]">
                <div
                  aria-hidden="true"
                  className="absolute -top-6 right-2 h-24 w-40 rotate-6 rounded-xl border border-[var(--line-strong)] bg-[var(--bg-surface)]"
                />
                <div
                  aria-hidden="true"
                  className="absolute -bottom-6 left-4 h-20 w-36 -rotate-6 rounded-xl border border-[var(--line-strong)] bg-[var(--bg-surface)]"
                />
                <div className="relative overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-3 shadow-2xl">
                  <div className="flex items-center justify-between gap-3 px-1 pb-3">
                    <span className="rounded-full bg-[var(--moment)] px-2.5 py-1 text-[10px] font-extrabold tracking-[0.14em] text-white uppercase">
                      Live sync
                    </span>
                    <span className="flex items-center -space-x-1.5" aria-hidden="true">
                      {['#e5322d', '#f2c94c', '#27ae60', '#2f80ed'].map((color) => (
                        <span
                          key={color}
                          className="h-4 w-4 rounded-full border-2 border-[var(--bg-raised)]"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </span>
                  </div>
                  <div className="relative aspect-video overflow-hidden rounded-xl bg-[#0c0d10]">
                    <div className="absolute inset-0 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => setPlaying((v) => !v)}
                        aria-label={playing ? 'Jeda video' : 'Putar video'}
                        className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--moment)] text-white shadow-lg hover:bg-[var(--moment-strong)]"
                      >
                        {playing ? (
                          <Pause className="h-6 w-6" aria-hidden="true" />
                        ) : (
                          <Play className="h-6 w-6 pl-0.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p className="absolute bottom-3 left-3 text-xs font-semibold text-white/60">
                      Room DEMK42 · Big Buck Bunny
                    </p>
                  </div>
                  <div className="px-1 pt-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-[var(--text-secondary)]" style={monoStyle}>
                        {formatTime(position)} / {formatTime(TOTAL_SEC)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--sync)]" aria-hidden="true" />
                        Sinkron · 4 penonton
                      </span>
                    </div>
                    <div
                      ref={timelineRef}
                      role="slider"
                      tabIndex={0}
                      aria-label="Posisi video"
                      aria-valuemin={0}
                      aria-valuemax={TOTAL_SEC}
                      aria-valuenow={position}
                      aria-valuetext={`${formatTime(position)} dari ${formatTime(TOTAL_SEC)}`}
                      onClick={(e) => seekFromClientX(e.clientX)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowLeft') setPosition((p) => Math.max(0, p - 10));
                        if (e.key === 'ArrowRight') setPosition((p) => Math.min(TOTAL_SEC, p + 10));
                      }}
                      className="relative mt-2 h-6 cursor-pointer"
                    >
                      <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-[var(--line-strong)]" />
                      <div
                        className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-[var(--moment)]"
                        style={{ width: `${progressPct}%` }}
                      />
                      {MOMENTS.map((m) => (
                        <button
                          key={m.sec}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPosition(m.sec);
                          }}
                          aria-label={`Tandai momen ${m.time}`}
                          className="absolute top-1/2 z-10 h-4 w-1 -translate-y-1/2 rounded-full bg-[var(--moment)]"
                          style={{ left: `${(m.sec / TOTAL_SEC) * 100}%` }}
                        />
                      ))}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 z-[5] h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text-primary)]"
                        style={{ left: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
                <p className="relative z-10 mt-3 text-center text-xs text-[var(--text-muted)]">
                  Room #DEMK42 — semua penonton di detik yang sama.
                </p>
              </div>
            </motion.div>
          </div>
        </section>
        <section aria-label="Ruang 3D interaktif" className="mx-auto max-w-6xl px-4 pt-12 pb-4 sm:px-6">
          <motion.div {...reveal} className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                Ruang nonton yang bisa diklik.
              </h2>
              <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-[var(--text-secondary)]">
                Diorama 3D ringan: nyalakan TV, atur lampu, dan biarkan hujan turun di jendela.
                Bukan sekadar hiasan — coba langsung dari mouse atau layar sentuh.
              </p>
            </div>
            <div className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-3 sm:p-4">
              <PlayRoomScene />
            </div>
          </motion.div>
        </section>
        <section aria-label="Film dan room" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <motion.div {...reveal}>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Mulai dari yang sedang ditonton</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {POSTERS.map((poster) => (
                <article
                  key={poster.title}
                  className="group rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] p-2 transition-transform duration-200 hover:-translate-y-1 hover:border-[var(--moment)]/60 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[var(--bg-surface)]">
                    {poster.video ? (
                      <video
                        src={poster.video}
                        poster={poster.image}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                        className="h-full w-full object-cover opacity-85 transition-opacity duration-200 group-hover:opacity-100 motion-reduce:opacity-100"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- local 40 KB still, no loader needed
                      <img
                        src={poster.image}
                        alt=""
                        loading="lazy"
                        width={640}
                        height={400}
                        className="h-full w-full object-cover opacity-85 transition-opacity duration-200 group-hover:opacity-100"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                    />
                    <p className="absolute inset-x-2.5 bottom-2 text-sm leading-snug font-extrabold text-white">
                      {poster.title}
                    </p>
                  </div>
                  <p className="px-1 pt-2 pb-1 text-xs text-[var(--text-muted)]">{poster.meta}</p>
                </article>
              ))}
            </div>
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              Gambar dari film terbuka Blender Foundation (CC BY 3.0).
            </p>
          </motion.div>
        </section>

        <section id="fitur" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-16 sm:px-6">
          <motion.div {...reveal}>
            <div className="flex items-baseline justify-between gap-4 border-b border-[var(--line-strong)] pb-4">
              <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Fitur utama</h2>
              <span className="mono text-[11px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                04
              </span>
            </div>
            <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
              {RUNDOWN.map((item, i) => (
                <motion.div
                  key={item.title}
                  {...reveal}
                  transition={{ ...reveal.transition, delay: i * 0.04 }}
                  className="grid grid-cols-[2rem_1fr] gap-x-3"
                >
                  <span className="mono pt-0.5 text-xs font-semibold text-[var(--moment-text)]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="text-base font-bold">{item.title}</h3>
                    <p className="mt-1 max-w-[46ch] text-sm leading-relaxed text-[var(--text-secondary)]">
                      {item.body}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        <section className="border-t border-[var(--line-strong)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-12 sm:flex-row sm:items-end sm:justify-between sm:px-6">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">Satu kode room untuk semua orang.</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">Masuk, bagikan kode, lalu mulai nonton bareng.</p>
            </div>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center self-start rounded-lg bg-[var(--moment)] px-5 text-sm font-bold text-white hover:bg-[var(--moment-strong)] sm:self-auto"
            >
              Masuk ke ArWatcher
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line-strong)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>ArWatcher · Watch &amp; Discuss</span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href="/privasi" className="font-semibold hover:text-[var(--text-primary)] hover:underline">
              Kebijakan Privasi
            </Link>
            <Link href="/syarat" className="font-semibold hover:text-[var(--text-primary)] hover:underline">
              Syarat Layanan
            </Link>
            <span>Gunakan sumber video yang legal dan memiliki izin penayangan.</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
