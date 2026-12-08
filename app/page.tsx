'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Logo } from '@/components/Logo';
import { motion, useScroll, useSpring } from 'motion/react';
import {
  Bookmark,
  Clapperboard,
  ListVideo,
  MessageCircle,
  Pause,
  Play,
  Users,
} from 'lucide-react';

// Decorative Three.js hero background, lazy-loaded so three.js stays
// out of the first-load bundle and never blocks the hero content.
const HeroScene = dynamic(() => import('@/components/HeroScene'), { ssr: false });

const TOTAL_SEC = 1448; // 24:08
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I

const MOMENTS = [
  { sec: 261, time: '04:21', note: 'Intro selesai, mulai pembahasan.' },
  { sec: 761, time: '12:41', note: 'Berhenti di sini. Ini yang mau kita bahas.' },
  { sec: 1056, time: '17:36', note: 'Contoh kedua, bandingkan dengan yang pertama.' },
];

const POSTERS = [
  { title: 'Big Buck Bunny', meta: 'Klip demo · 24:08' },
  { title: 'Movie Night', meta: 'Room · 6 peserta' },
  { title: 'Review Ujian', meta: 'Kelompok belajar' },
  { title: 'Diskusi Film', meta: 'Room · Arsip' },
];

const RUNDOWN = [
  {
    icon: Users,
    title: 'Sinkron tanpa drift',
    body: 'Host mengatur play, pause, dan seek. Semua peserta mengikuti posisi yang sama, tanpa perlu menekan apa pun.',
  },
  {
    icon: Bookmark,
    title: 'Tandai Momen',
    body: 'Tandai detiknya, tulis catatan singkat, lalu ekspor catatan sesi ke Markdown atau JSON.',
  },
  {
    icon: MessageCircle,
    title: 'Chat dan reaksi',
    body: 'Diskusi berjalan di samping layar, tanpa menutupi video yang sedang diputar.',
  },
  {
    icon: ListVideo,
    title: 'Antrean tonton',
    body: 'Kirim URL atau upload film lokal. Host yang mengatur urutan putarnya.',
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

  const currentMoment =
    [...MOMENTS].reverse().find((m) => m.sec <= position) ??
    MOMENTS[0] ?? { sec: 0, time: '00:00', note: 'Awal sesi.' };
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
          <Link href="/" aria-label="ArWatcher" className="inline-flex">
            <Logo />
          </Link>
          <nav aria-label="Autentikasi" className="flex items-center gap-1">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Masuk
            </Link>
            <Link
              href="/login?mode=register"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
            >
              Daftar
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          {/* Scene stays on the right half so the headline keeps a clean backdrop. */}
          <div className="pointer-events-none absolute inset-0 hidden opacity-40 [mask-image:linear-gradient(to_right,transparent_0%,black_40%)] lg:block">
            <HeroScene />
          </div>
          <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 pt-14 pb-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:pt-20">
            <motion.div {...reveal}>
              <h1 className="max-w-[16ch] text-[2.5rem] leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-6xl">
                Nonton bareng, tetap di detik yang sama.
              </h1>
              <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-[var(--text-secondary)]">
                ArWatcher adalah room privat berkode enam karakter untuk nonton bersama. Host mengatur
                play, pause, dan seek. Peserta mengikuti timeline yang sama, berdiskusi, lalu menandai
                detik yang ingin dibahas.
              </p>

              <form onSubmit={joinRoom} className="mt-8" aria-label="Gabung room">
                <div className="rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4">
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
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[var(--moment)] px-5 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
                    >
                      Gabung room
                    </button>
                  </div>
                  {codeError ? (
                    <p role="alert" className="mt-3 rounded-lg border border-[var(--moment)]/40 bg-[var(--moment-soft)] px-3 py-2 text-sm font-semibold">
                      {codeError}
                    </p>
                  ) : null}
                </div>
              </form>

              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] px-5 text-sm font-bold hover:border-[var(--line-strong)]"
                >
                  Buat room pertama
                </Link>
                <Link
                  href="/login?next=/room/DEMK42"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Coba room demo
                </Link>
              </div>
            </motion.div>

            <motion.div {...reveal} transition={{ ...reveal.transition, delay: 0.08 }}>
              <div className="overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--bg-raised)]">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-xs font-bold text-[var(--text-secondary)]" style={monoStyle}>
                    Room DEMK42
                  </span>
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--sync)]" aria-hidden="true" />
                    Sinkron
                    <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" /> 6 peserta
                    </span>
                  </span>
                </div>

                <div className="relative aspect-video bg-[var(--bg-surface)]">
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
                    <Clapperboard className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
                    <p className="text-xl font-extrabold tracking-tight">Big Buck Bunny</p>
                    <p className="text-sm text-[var(--text-muted)]">Klip demo · diputar di dalam room</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlaying((v) => !v)}
                    aria-label={playing ? 'Jeda video' : 'Putar video'}
                    className="absolute top-1/2 left-1/2 inline-flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--moment)] text-white hover:bg-[var(--moment-strong)]"
                  >
                    {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5 pl-0.5" aria-hidden="true" />}
                  </button>
                </div>

                <div className="border-t border-[var(--line-strong)] bg-[var(--bg-void)] px-4 py-3">
                  <p className="text-sm font-semibold">“{currentMoment.note}”</p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">Rani · {currentMoment.time}</p>
                </div>

                <div className="px-4 pt-3 pb-4">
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
                    className="relative h-6 cursor-pointer"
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
                  <div className="mt-1 flex justify-between text-xs text-[var(--text-muted)]" style={monoStyle}>
                    <span>
                      {formatTime(position)} · Tandai Momen
                    </span>
                    <span>{formatTime(TOTAL_SEC)}</span>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                Ilustrasi timeline bersama. Video asli diputar di dalam room, bukan di halaman ini.
              </p>
            </motion.div>
          </div>
        </section>

        <section aria-label="Film dan room" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <motion.div {...reveal}>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Mulai dari yang sedang ditonton</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {POSTERS.map((poster) => (
                <article key={poster.title} className="rounded-lg border border-[var(--line-strong)] bg-[var(--bg-raised)] p-3">
                  <div className="flex aspect-[3/4] items-end rounded-md bg-[var(--bg-surface)] p-3">
                    <p className="text-sm leading-snug font-extrabold">{poster.title}</p>
                  </div>
                  <p className="mt-2.5 text-xs text-[var(--text-muted)]">{poster.meta}</p>
                </article>
              ))}
            </div>
          </motion.div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <motion.div {...reveal}>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Cara kerjanya</h2>
            <div className="mt-8 border-t border-[var(--line-strong)]">
              {RUNDOWN.map((item, i) => (
                <motion.div
                  key={item.title}
                  {...reveal}
                  transition={{ ...reveal.transition, delay: i * 0.05 }}
                  className="grid gap-2 border-b border-[var(--line-strong)] py-6 sm:grid-cols-[2.5rem_1fr]"
                >
                  <item.icon className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
                  <div>
                    <h3 className="text-base font-extrabold">{item.title}</h3>
                    <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-[var(--text-secondary)]">{item.body}</p>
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
          <span>Gunakan sumber video yang legal dan memiliki izin penayangan.</span>
        </div>
      </footer>
    </div>
  );
}
