'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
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
          { name: 'Buat room baru', body: 'Isi nama room, pilih akses, tekan Lanjut atur video. Aktif setelah nama terisi minimal 2 karakter.' },
          { name: 'Akses: Privat', body: 'Hanya yang punya kode enam karakter yang bisa masuk. Untuk nonton dengan teman tertentu.' },
          { name: 'Akses: Publik', body: 'Muncul di daftar Room publik semua pengguna. Akses masih bisa diubah di langkah berikutnya.' },
          { name: 'Lanjut atur video', body: 'Pilih sumber: cari di YouTube, tempel link, atau upload file. Lalu tekan Buat room.' },
          { name: 'Gabung room', body: 'Tempel kode enam karakter dari host, tekan Gabung ke Room. Huruf besar/kecil tidak masalah.' },
          { name: 'Room publik', body: 'Room aktif yang terbuka. Bisa dicari dari nama room, kode, atau nama host. Tekan Gabung untuk masuk.' },
          { name: 'Riwayat', body: 'Room yang pernah kamu buat atau ikuti. Yang sudah ditutup bisa dibuka sebagai arsip baca-saja, atau dihapus.' },
        ],
      },
    ],
  },
  {
    id: 'room',
    label: 'Di dalam room',
    title: 'Di dalam room',
    intro: 'Kontrol sesi, layar video, peserta, dan momen.',
    icon: Clapperboard,
    cta: { href: '/dashboard', label: 'Buat room pertamamu' },
    groups: [
      {
        title: 'Bagian atas room',
        items: [
          { name: 'Kode room', body: 'Enam karakter di kiri atas. Bagikan kode ini, atau tekan Salin Link untuk tautan langsung.' },
          { name: 'Label Privat / Publik', body: 'Menunjukkan siapa yang boleh masuk. Host bisa mengubahnya lewat Pengaturan.' },
          { name: 'Status Terhubung', body: 'Hijau berarti sinkron jalan. Host putus? Playback dijeda sampai host kembali.' },
          { name: 'Salin Link', body: 'Menyalin tautan room, siap ditempel ke chat atau grup.' },
          { name: 'Pengaturan', body: 'Host mengubah nama room, akses, dan izin request video dari peserta.' },
          { name: 'Antrean', body: 'Video yang diputar, daftar berikutnya, request peserta, cari YouTube atau upload.' },
          { name: 'Chat', body: 'Kolom obrolan room. Yang belum membuka chat tetap dapat notifikasi pesan baru.' },
          { name: 'Tutup Room', body: 'Mengakhiri sesi untuk semua. Room jadi arsip baca-saja, tidak bisa diputar lagi.' },
        ],
      },
      {
        title: 'Layar video',
        items: [
          { name: 'Putar bareng', body: 'Tombol besar di tengah layar. Sekali tekan, semua peserta mulai di detik yang sama.' },
          { name: 'Play / Jeda', body: 'Di bar bawah. Host memulai atau menghentikan playback seluruh room.' },
          { name: 'Geser waktu', body: 'Slider memindahkan posisi video. Semua peserta ikut pindah.' },
          { name: 'CC / subtitle', body: 'Pilih bahasa teks YouTube, atau CC off untuk mematikan. Ganti bahasa tanpa memuat ulang video.' },
          { name: 'Isi layar', body: 'Video non-16:9 (misalnya 4:3) diperbesar memenuhi layar, tanpa bar hitam.' },
          { name: 'Volume & layar penuh', body: 'Volume hanya di perangkatmu. Ikon panah kanan untuk layar penuh.' },
          { name: 'Reaksi emoji', body: 'Enam emoji di bawah video, melayang dan dilihat semua peserta.' },
        ],
      },
      {
        title: 'Panel peserta dan momen',
        items: [
          { name: 'Sekarang di room', body: 'Daftar peserta online. Host bisa membisukan, mengeluarkan, atau memulihkan peserta.' },
          { name: 'Tandai Momen', body: 'Simpan detik penting + catatan singkat. Host bisa melompat ke momen itu.' },
          { name: 'Momen (di HP)', body: 'Tab ini menggulir ke daftar momen di bawah video.' },
          { name: 'Peserta (di HP)', body: 'Tab ini membuka daftar peserta dari bawah layar.' },
        ],
      },
    ],
  },
  {
    id: 'peserta',
    label: 'Jadi peserta',
    title: 'Kalau kamu peserta (bukan host)',
    intro: 'Playback diatur host, tapi kamu tetap punya kontrol sendiri.',
    icon: Users,
    cta: { href: '/dashboard', label: 'Gabung pakai kode' },
    groups: [
      {
        items: [
          { name: 'Volume & layar penuh', body: 'Diubah sendiri, tidak memengaruhi peserta lain.' },
          { name: 'Kirim request tonton', body: 'Buka Antrean, cari/tempel video, tekan Kirim. Host memilih putar sekarang atau antre.' },
          { name: 'Chat & reaksi', body: 'Ikut diskusi tanpa mengubah playback. Reaksi muncul di video semua orang.' },
          { name: 'Menandai momen', body: 'Peserta boleh menambah catatan momen. Hanya host yang bisa melompat ke detiknya.' },
        ],
      },
    ],
  },
];

const FAQS = [
  { q: 'Kenapa video tidak langsung jalan?', a: 'Browser memblokir suara otomatis sebelum kamu menyentuh halaman. Tekan sekali tombol putar, video berikutnya jalan sendiri.' },
  { q: 'Bisa pakai video selain YouTube?', a: 'Bisa. Tempel link .mp4/.m3u8, atau upload MP4, MKV, MOV, WEBM sampai 3 GiB.' },
  { q: 'Room bisa dibuka lagi?', a: 'Room yang ditutup tersimpan di Riwayat sebagai arsip baca-saja: chat dan momen terbaca, playback tidak.' },
  { q: 'Siapa yang boleh mengubah playback?', a: 'Hanya host. Peserta tetap bisa volume, layar penuh, chat, reaksi, dan request video.' },
];

const TABS = [
  { id: 'mulai', label: 'Mulai cepat', icon: Rocket },
  ...CHAPTERS.map((c) => ({ id: c.id, label: c.label, icon: c.icon })),
  { id: 'faq', label: 'Tanya jawab', icon: HelpCircle },
] as const;

type TabId = (typeof TABS)[number]['id'];

function tabFromHash(): TabId {
  const id = window.location.hash.replace('#', '');
  return TABS.some((t) => t.id === id) ? (id as TabId) : 'mulai';
}

// Tab aktif hidup di hash URL: bisa dibagikan, tombol Kembali masuk akal.
const hashListeners = new Set<() => void>();
function subscribeHash(listener: () => void) {
  hashListeners.add(listener);
  window.addEventListener('hashchange', listener);
  window.addEventListener('popstate', listener);
  return () => {
    hashListeners.delete(listener);
    window.removeEventListener('hashchange', listener);
    window.removeEventListener('popstate', listener);
  };
}
function notifyHash() {
  hashListeners.forEach((listener) => listener());
}
function subscribeNever() {
  return () => {};
}

function FaqItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const panelId = `faq-panel-${index}`;
  return (
    <div className="h-fit rounded-xl border border-[#26344D] bg-[#16233A]">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5322D]"
        >
          {q}
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-[#E5322D] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </h3>
      {open && (
        <p id={panelId} className="px-4 pb-4 text-sm leading-relaxed text-[#A9B7CC]">
          {a}
        </p>
      )}
    </div>
  );
}

function CtaLink({ href, label, solid = false }: { href: string; label: string; solid?: boolean }) {
  return (
    <Link
      href={href}
      className={
        solid
          ? 'inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#E5322D] px-4 text-sm font-bold text-white hover:bg-[#C92A26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
          : 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#E5322D] px-4 text-sm font-bold text-[#FF8F8A] hover:bg-[#E5322D]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5322D]'
      }
    >
      {label}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}

export default function PanduanClient({ isNew }: { isNew: boolean }) {
  const active = useSyncExternalStore(subscribeHash, tabFromHash, () => 'mulai' as TabId);
  const reduceMotion = useSyncExternalStore(
    subscribeNever,
    () => document.documentElement.dataset.reduceMotion === 'true',
    () => false,
  );
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectTab = useCallback((id: TabId, focus = false) => {
    // pushState supaya tombol Kembali browser kembali ke bab sebelumnya.
    window.history.pushState(null, '', `#${id}`);
    notifyHash();
    if (focus) {
      const index = TABS.findIndex((t) => t.id === id);
      tabRefs.current[index]?.focus();
    }
  }, []);

  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    const target = next === null ? undefined : TABS[next];
    if (target) {
      event.preventDefault();
      selectTab(target.id, true);
    }
  };

  const chapter = CHAPTERS.find((c) => c.id === active);

  return (
    <div className="min-h-screen bg-[#0D1526] text-[#F4F6F8]">
      <header className="sticky top-0 z-30 border-b border-[#26344D] bg-[#0D1526]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 pt-3 sm:px-6">
          <p className="inline-flex items-center gap-2 text-[15px] font-extrabold">
            <BookOpen className="h-5 w-5 text-[#E5322D]" aria-hidden="true" />
            Panduan ArWatcher
          </p>
          <Link
            href="/dashboard"
            className="inline-flex min-h-10 items-center rounded-lg bg-[#E5322D] px-3.5 text-sm font-bold text-white hover:bg-[#C92A26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Ke dashboard
          </Link>
        </div>
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
          <div
            role="tablist"
            aria-label="Bab panduan"
            className="-mb-px flex gap-1.5 overflow-x-auto py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((tab, index) => {
              const selected = active === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectTab(tab.id)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5322D] sm:text-[15px] ${
                    selected
                      ? 'border-[#E5322D] bg-[#E5322D] text-white'
                      : 'border-[#26344D] bg-[#16233A] text-[#A9B7CC] hover:border-[#3A4E73] hover:text-[#F4F6F8]'
                  }`}
                >
                  <tab.icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
        <motion.div
          key={active}
          role="tabpanel"
          id={`panel-${active}`}
          aria-labelledby={`tab-${active}`}
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
        >
          {active === 'mulai' && (
            <section>
              <h1 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                {isNew ? 'Akun kamu siap. Ini cara pakainya.' : 'Nonton bareng, tanpa selisih detik.'}
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#A9B7CC] sm:text-lg">
                Tiga langkah ini saja untuk mulai. Detail tiap tombol ada di tab di atas —
                buka seperlunya, tidak harus dibaca semua.
              </p>
              <ol className="mt-6 grid gap-3 sm:grid-cols-3">
                {[
                  { step: 'Buat room', body: 'Beri nama, pilih Privat atau Publik.' },
                  { step: 'Pilih video', body: 'Cari di YouTube, tempel link, atau upload file.' },
                  { step: 'Bagikan kode', body: 'Kode enam karakter. Semua nonton di detik yang sama.' },
                ].map((s, i) => (
                  <li key={s.step} className="rounded-xl border border-[#26344D] bg-[#16233A] p-5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E5322D] text-base font-extrabold text-white">
                      {i + 1}
                    </span>
                    <p className="mt-3 text-lg font-extrabold">{s.step}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[#A9B7CC]">{s.body}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[#7E8DA6]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26344D] bg-[#101B30] px-3 py-1.5">
                  <Users className="h-4 w-4" aria-hidden="true" /> Host mengatur playback
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26344D] bg-[#101B30] px-3 py-1.5">
                  <Play className="h-4 w-4" aria-hidden="true" /> Peserta ikut otomatis
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26344D] bg-[#101B30] px-3 py-1.5">
                  <MonitorPlay className="h-4 w-4" aria-hidden="true" /> Bisa dari HP
                </span>
                <span className="ml-auto">
                  <CtaLink href="/dashboard" label="Mulai buat room" solid />
                </span>
              </div>
            </section>
          )}

          {chapter && (
            <section>
              <h2 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                <chapter.icon className="h-7 w-7 shrink-0 text-[#E5322D]" aria-hidden="true" />
                {chapter.title}
              </h2>
              <p className="mt-2 text-base text-[#A9B7CC]">{chapter.intro}</p>
              {chapter.groups.map((group) => (
                <div key={group.title ?? chapter.id} className="mt-6">
                  {group.title && <h3 className="text-base font-extrabold text-[#FF8F8A]">{group.title}</h3>}
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {group.items.map((item) => (
                      <article
                        key={item.name}
                        className="rounded-xl border border-[#26344D] bg-[#16233A] p-4"
                      >
                        <h4 className="text-[15px] font-extrabold">{item.name}</h4>
                        <p className="mt-1 text-sm leading-relaxed text-[#A9B7CC]">{item.body}</p>
                      </article>
                    ))}
                  </div>
                </div>
              ))}
              {chapter.cta && (
                <div className="mt-6">
                  <CtaLink href={chapter.cta.href} label={chapter.cta.label} />
                </div>
              )}
            </section>
          )}

          {active === 'faq' && (
            <section>
              <h2 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                <HelpCircle className="h-7 w-7 shrink-0 text-[#E5322D]" aria-hidden="true" />
                Tanya jawab
              </h2>
              <p className="mt-2 text-base text-[#A9B7CC]">Masalah yang paling sering muncul, dijawab singkat.</p>
              <div className="mt-5 grid items-start gap-3 lg:grid-cols-2">
                {FAQS.map((faq, i) => (
                  <FaqItem key={faq.q} q={faq.q} a={faq.a} index={i} />
                ))}
              </div>
            </section>
          )}
        </motion.div>

        <footer className="mt-10 border-t border-[#26344D] pt-5 text-sm text-[#7E8DA6]">
          Baca juga{' '}
          <Link href="/syarat" className="font-bold text-[#A9B7CC] underline underline-offset-2">
            Syarat Layanan
          </Link>{' '}
          dan{' '}
          <Link href="/privasi" className="font-bold text-[#A9B7CC] underline underline-offset-2">
            Kebijakan Privasi
          </Link>
          .
        </footer>
      </main>
    </div>
  );
}
