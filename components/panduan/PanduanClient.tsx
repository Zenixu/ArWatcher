'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Clapperboard,
  HelpCircle,
  LayoutDashboard,
  MonitorPlay,
  Play,
  Rocket,
  Users,
} from 'lucide-react';

type GuideItem = { name: string; body: string };
type Chapter = {
  id: string;
  label: string;
  title: string;
  intro: string;
  icon: typeof Rocket;
  groups: { title?: string; items: GuideItem[] }[];
  cta?: { href: string; label: string };
};

const CHAPTERS: Chapter[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Dashboard: buat dan cari room',
    intro: 'Semua room dibuat dan dicari dari sini.',
    icon: LayoutDashboard,
    cta: { href: '/dashboard', label: 'Buka dashboard' },
    groups: [
      {
        items: [
          { name: 'Buat room baru', body: 'Isi nama room (contoh: Belajar Fisika Bab 4), pilih akses, lalu tekan Lanjut atur video. Tombol ini baru aktif setelah nama terisi minimal 2 karakter.' },
          { name: 'Akses room: Privat', body: 'Room hanya bisa dimasuki orang yang punya kode enam karakter. Pilih ini kalau menonton dengan teman tertentu.' },
          { name: 'Akses room: Publik', body: 'Room muncul di daftar Room publik milik semua pengguna, jadi orang lain bisa ikut tanpa diminta. Akses masih bisa diubah di langkah berikutnya.' },
          { name: 'Lanjut atur video', body: 'Membuka langkah 2: pilih sumber video (cari di YouTube, tempel link, atau upload file). Setelah video dipilih, tekan Buat room.' },
          { name: 'Gabung room', body: 'Tempel kode enam karakter dari host, lalu tekan Gabung ke Room. Kode tidak peka huruf besar atau kecil.' },
          { name: 'Room publik', body: 'Daftar room yang sedang aktif dan terbuka. Ada kolom pencarian berdasarkan nama room, kode, atau nama host. Tekan Gabung untuk masuk.' },
          { name: 'Riwayat', body: 'Room yang pernah kamu buat atau ikuti. Room yang sudah ditutup bisa dibuka lagi sebagai arsip baca-saja, atau dihapus dari daftar.' },
        ],
      },
    ],
  },
  {
    id: 'room',
    label: 'Di dalam room',
    title: 'Di dalam room',
    intro: 'Kontrol sesi, layar video, peserta, dan momen — satu bab, tiga kelompok.',
    icon: Clapperboard,
    cta: { href: '/dashboard', label: 'Buat room pertamamu' },
    groups: [
      {
        title: 'Bagian atas room',
        items: [
          { name: 'Kode room', body: 'Enam karakter di kiri atas. Bagikan kode ini, atau tekan Salin Link untuk mengirim tautan langsung.' },
          { name: 'Label Privat / Publik', body: 'Menunjukkan siapa yang boleh masuk. Host bisa mengubahnya lewat Pengaturan.' },
          { name: 'Status Terhubung', body: 'Hijau berarti sinkronisasi jalan. Kalau host putus, muncul peringatan dan playback dijeda sampai host kembali.' },
          { name: 'Salin Link', body: 'Menyalin tautan room ke clipboard, siap ditempel ke chat atau grup.' },
          { name: 'Pengaturan', body: 'Host dapat mengubah nama room, akses, dan mengizinkan atau menutup request video dari peserta.' },
          { name: 'Antrean', body: 'Membuka panel antrean: video yang sedang diputar, daftar berikutnya, request peserta, dan tombol cari video YouTube atau upload.' },
          { name: 'Chat', body: 'Membuka kolom obrolan room. Peserta yang belum membuka chat tetap melihat notifikasi pesan baru.' },
          { name: 'Tutup Room', body: 'Mengakhiri sesi untuk semua orang. Room berubah jadi arsip baca-saja dan tidak bisa diputar lagi.' },
        ],
      },
      {
        title: 'Layar video',
        items: [
          { name: 'Putar bareng', body: 'Tombol besar di tengah layar saat video belum mulai. Menekannya memutar video untuk semua peserta di detik yang sama.' },
          { name: 'Play / Jeda', body: 'Ada di bar bawah. Host menekan ini untuk memulai atau menghentikan playback seluruh room.' },
          { name: 'Geser waktu', body: 'Slider di bar bawah memindahkan posisi video. Semua peserta ikut pindah, bukan hanya layar host.' },
          { name: 'CC off', body: 'Pilihan subtitle YouTube. Pilih bahasa untuk menampilkan teks, atau CC off untuk mematikannya — berganti bahasa tidak memuat ulang video.' },
          { name: 'Isi layar', body: 'Memperbesar video non-16:9 (misalnya 4:3) agar memenuhi layar tanpa bar hitam di kiri dan kanan.' },
          { name: 'Volume dan layar penuh', body: 'Volume hanya berlaku di perangkatmu sendiri. Ikon panah di kanan memasukkan video ke layar penuh.' },
          { name: 'Reaksi emoji', body: 'Enam emoji di bawah video. Emoji melayang di tengah video dan dilihat semua peserta, tanpa mengganggu playback.' },
        ],
      },
      {
        title: 'Panel peserta dan momen',
        items: [
          { name: 'Sekarang di room', body: 'Daftar peserta yang online. Host bisa membisukan, mengeluarkan, atau memulihkan peserta yang salah dikeluarkan.' },
          { name: 'Tandai Momen', body: 'Menyimpan detik penting beserta catatan singkat. Host bisa melompat ke momen itu dengan menekan tandanya.' },
          { name: 'Momen', body: 'Di HP, tab ini menggulir ke daftar momen yang ada di bawah video.' },
          { name: 'Peserta', body: 'Di HP, tab ini membuka daftar peserta dari bawah layar.' },
        ],
      },
    ],
  },
  {
    id: 'peserta',
    label: 'Jadi peserta',
    title: 'Kalau kamu peserta (bukan host)',
    intro: 'Playback diatur host, tetapi kamu tetap punya kontrol sendiri.',
    icon: Users,
    cta: { href: '/dashboard', label: 'Gabung pakai kode' },
    groups: [
      {
        items: [
          { name: 'Volume dan layar penuh', body: 'Bisa diubah sendiri tanpa memengaruhi peserta lain.' },
          { name: 'Kirim request tonton', body: 'Buka Antrean, cari video di YouTube atau tempel link, lalu tekan Kirim. Host menerima notifikasi dan memilih memutar sekarang atau mengantrekannya.' },
          { name: 'Chat dan reaksi', body: 'Ikut berdiskusi tanpa mengubah playback. Reaksi emoji muncul di video semua orang.' },
          { name: 'Menandai momen', body: 'Peserta boleh menambah catatan momen. Hanya host yang bisa melompat ke detik tersebut.' },
        ],
      },
    ],
  },
];

const FAQS = [
  { q: 'Kenapa video tidak langsung jalan?', a: 'Browser memblokir suara otomatis sebelum kamu menyentuh halaman. Tekan sekali tombol putar, setelah itu video berikutnya jalan sendiri.' },
  { q: 'Bisa pakai video selain YouTube?', a: 'Bisa. Tempel link file .mp4 atau .m3u8, atau upload file MP4, MKV, MOV, atau WEBM sampai 3 GiB.' },
  { q: 'Apakah room bisa dibuka lagi?', a: 'Room yang sudah ditutup tersimpan di Riwayat sebagai arsip baca-saja: chat dan momen masih terbaca, playback tidak.' },
  { q: 'Siapa yang boleh mengubah playback?', a: 'Hanya host. Peserta tetap bisa mengatur volume, layar penuh, chat, reaksi, dan mengirim request video.' },
];

const NAV = [
  { id: 'mulai', label: 'Mulai cepat', icon: Rocket },
  ...CHAPTERS.map((c) => ({ id: c.id, label: c.label, icon: c.icon })),
  { id: 'faq', label: 'Tanya jawab', icon: HelpCircle },
];

function useActiveChapter() {
  const [active, setActive] = useState('mulai');
  useEffect(() => {
    const sections = NAV.map((n) => document.getElementById(n.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);
  return active;
}

/** Reveal sekali jalan: konten terlihat secara alami, animasi hanya pemanis. */
function Reveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add('rise');
            observer.disconnect();
          }
        }
      },
      { threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

function FaqItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const panelId = `faq-panel-${index}`;
  return (
    <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--bg-raised)]">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sync)] sm:px-5"
        >
          {q}
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-[var(--moment)] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </h3>
      {open && (
        <p id={panelId} className="px-4 pb-4 text-[15px] leading-relaxed text-[var(--text-secondary)] sm:px-5">
          {a}
        </p>
      )}
    </div>
  );
}

export default function PanduanClient({ isNew }: { isNew: boolean }) {
  const active = useActiveChapter();

  const navLink = (id: string, label: string, Icon: typeof Rocket, chip: boolean) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={active === id ? 'true' : undefined}
      className={
        chip
          ? `inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold transition-colors ${
              active === id
                ? 'border-[var(--moment)] bg-[var(--moment)] text-white'
                : 'border-[var(--line-strong)] bg-[var(--bg-raised)] text-[var(--text-secondary)]'
            }`
          : `flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-[15px] font-bold transition-colors ${
              active === id
                ? 'bg-[var(--moment-soft)] text-[var(--moment-text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
            }`
      }
    >
      <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
      {label}
    </a>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--line-strong)] bg-[var(--bg-void)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="inline-flex items-center gap-2 text-[15px] font-extrabold">
            <BookOpen className="h-5 w-5 text-[var(--moment)]" aria-hidden="true" />
            Panduan ArWatcher
          </p>
          <Link
            href="/dashboard"
            className="inline-flex min-h-10 items-center rounded-lg bg-[var(--moment)] px-3.5 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
          >
            Ke dashboard
          </Link>
        </div>
        <nav aria-label="Bab panduan" className="flex gap-2 overflow-x-auto px-4 pb-3 sm:px-6 lg:hidden">
          {NAV.map((n) => navLink(n.id, n.label, n.icon, true))}
        </nav>
      </header>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block">
          <nav aria-label="Bab panduan" className="sticky top-24 space-y-1 py-10">
            {NAV.map((n) => navLink(n.id, n.label, n.icon, false))}
          </nav>
        </aside>

        <main className="min-w-0 py-8 sm:py-10">
          <section id="mulai" className="scroll-mt-32 lg:scroll-mt-24">
            <Reveal>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                {isNew ? 'Akun kamu siap. Ini cara pakainya.' : 'Nonton bareng, tanpa selisih detik.'}
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                Panduan ini berbab pendek — lompat saja ke bab yang kamu butuhkan lewat menu,
                tidak harus dibaca urut dari atas.
              </p>
            </Reveal>

            <Reveal className="mt-6">
              <ol className="grid gap-3 sm:grid-cols-3">
                {[
                  { step: 'Buat room', body: 'Beri nama, pilih Privat atau Publik.' },
                  { step: 'Pilih video', body: 'Cari di YouTube, tempel link, atau upload file.' },
                  { step: 'Bagikan kode', body: 'Kode enam karakter. Semua nonton di detik yang sama.' },
                ].map((s, i) => (
                  <li
                    key={s.step}
                    className="rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-4"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--moment)] text-sm font-extrabold text-white">
                      {i + 1}
                    </span>
                    <p className="mt-3 text-base font-extrabold">{s.step}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{s.body}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-subtle)] px-3 py-1.5">
                  <Users className="h-4 w-4" aria-hidden="true" /> Host mengatur playback
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-subtle)] px-3 py-1.5">
                  <Play className="h-4 w-4" aria-hidden="true" /> Peserta ikut otomatis
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-subtle)] px-3 py-1.5">
                  <MonitorPlay className="h-4 w-4" aria-hidden="true" /> Bisa dari HP
                </span>
                <Link
                  href="/dashboard"
                  className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
                >
                  Mulai buat room
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </Reveal>
          </section>

          {CHAPTERS.map((chapter) => (
            <section key={chapter.id} id={chapter.id} className="mt-14 scroll-mt-32 lg:scroll-mt-24">
              <Reveal>
                <h2 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  <chapter.icon className="h-7 w-7 shrink-0 text-[var(--moment)]" aria-hidden="true" />
                  {chapter.title}
                </h2>
                <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
                  {chapter.intro}
                </p>
              </Reveal>
              {chapter.groups.map((group) => (
                <div key={group.title ?? chapter.id} className="mt-6">
                  {group.title && <h3 className="text-lg font-extrabold">{group.title}</h3>}
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {group.items.map((item) => (
                      <Reveal key={item.name}>
                        <article className="h-full rounded-xl border border-[var(--line-subtle)] bg-[var(--bg-raised)] p-4">
                          <h4 className="text-[15px] font-extrabold">{item.name}</h4>
                          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                            {item.body}
                          </p>
                        </article>
                      </Reveal>
                    ))}
                  </div>
                </div>
              ))}
              {chapter.cta && (
                <Link
                  href={chapter.cta.href}
                  className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--moment)] px-4 text-sm font-bold text-[var(--moment-text)] hover:bg-[var(--moment-soft)]"
                >
                  {chapter.cta.label}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </section>
          ))}

          <section id="faq" className="mt-14 scroll-mt-32 lg:scroll-mt-24">
            <Reveal>
              <h2 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                <HelpCircle className="h-7 w-7 shrink-0 text-[var(--moment)]" aria-hidden="true" />
                Tanya jawab
              </h2>
              <p className="mt-2 text-base text-[var(--text-secondary)]">
                Masalah yang paling sering muncul, dijawab singkat.
              </p>
            </Reveal>
            <div className="mt-5 space-y-3">
              {FAQS.map((faq, i) => (
                <FaqItem key={faq.q} q={faq.q} a={faq.a} index={i} />
              ))}
            </div>
          </section>

          <footer className="mt-14 border-t border-[var(--line-subtle)] pb-8 pt-6 text-sm text-[var(--text-muted)]">
            Baca juga{' '}
            <Link href="/syarat" className="font-bold underline underline-offset-2">
              Syarat Layanan
            </Link>{' '}
            dan{' '}
            <Link href="/privasi" className="font-bold underline underline-offset-2">
              Kebijakan Privasi
            </Link>
            .
          </footer>
        </main>
      </div>
    </div>
  );
}
