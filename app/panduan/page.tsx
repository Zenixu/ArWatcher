import Link from 'next/link';
import { ArrowRight, BookOpen, MonitorPlay, Play, Users } from 'lucide-react';

type GuideItem = { name: string; body: string };
type GuideSection = { title: string; intro: string; items: GuideItem[] };

const DASHBOARD_SECTIONS: GuideSection[] = [
  {
    title: 'Halaman Dashboard',
    intro: 'Semua room dibuat dan dicari dari sini.',
    items: [
      {
        name: 'Buat room baru',
        body: 'Isi nama room (contoh: Belajar Fisika Bab 4), pilih akses, lalu tekan Lanjut atur video. Tombol ini baru aktif setelah nama terisi minimal 2 karakter.',
      },
      {
        name: 'Akses room: Privat',
        body: 'Room hanya bisa dimasuki orang yang punya kode enam karakter. Pilih ini kalau menonton dengan teman tertentu.',
      },
      {
        name: 'Akses room: Publik',
        body: 'Room muncul di daftar Room publik milik semua pengguna, jadi orang lain bisa ikut tanpa diminta. Akses masih bisa diubah di langkah berikutnya.',
      },
      {
        name: 'Lanjut atur video',
        body: 'Membuka langkah 2: pilih sumber video (cari di YouTube, tempel link, atau upload file). Setelah video dipilih, tekan Buat room.',
      },
      {
        name: 'Gabung room',
        body: 'Tempel kode enam karakter dari host, lalu tekan Gabung ke Room. Kode tidak peka huruf besar atau kecil.',
      },
      {
        name: 'Room publik',
        body: 'Daftar room yang sedang aktif dan terbuka. Ada kolom pencarian berdasarkan nama room, kode, atau nama host. Tekan Gabung untuk masuk.',
      },
      {
        name: 'Riwayat',
        body: 'Room yang pernah kamu buat atau ikuti. Room yang sudah ditutup bisa dibuka lagi sebagai arsip baca-saja, atau dihapus dari daftar.',
      },
    ],
  },
];

const ROOM_SECTIONS: GuideSection[] = [
  {
    title: 'Bagian atas room',
    intro: 'Kontrol sesi dan akses cepat ke panel.',
    items: [
      {
        name: 'Kode room',
        body: 'Enam karakter di kiri atas. Bagikan kode ini, atau tekan Salin Link untuk mengirim tautan langsung.',
      },
      {
        name: 'Label Privat / Publik',
        body: 'Menunjukkan siapa yang boleh masuk. Host bisa mengubahnya lewat Pengaturan.',
      },
      {
        name: 'Status Terhubung',
        body: 'Hijau berarti sinkronisasi jalan. Kalau host putus, muncul peringatan dan playback dijeda sampai host kembali.',
      },
      {
        name: 'Salin Link',
        body: 'Menyalin tautan room ke clipboard, siap ditempel ke chat atau grup.',
      },
      {
        name: 'Pengaturan',
        body: 'Host dapat mengubah nama room, akses, dan mengizinkan atau menutup request video dari peserta.',
      },
      {
        name: 'Antrean',
        body: 'Membuka panel antrean: video yang sedang diputar, daftar berikutnya, request peserta, dan tombol cari video YouTube atau upload.',
      },
      {
        name: 'Chat',
        body: 'Membuka kolom obrolan room. Peserta yang belum membuka chat tetap melihat notifikasi pesan baru.',
      },
      {
        name: 'Tutup Room',
        body: 'Mengakhiri sesi untuk semua orang. Room berubah jadi arsip baca-saja dan tidak bisa diputar lagi.',
      },
    ],
  },
  {
    title: 'Layar video',
    intro: 'Kontrol playback. Hanya host yang mengubah posisi dan status putar.',
    items: [
      {
        name: 'Putar bareng',
        body: 'Tombol besar di tengah layar saat video belum mulai. Menekannya memutar video untuk semua peserta di detik yang sama.',
      },
      {
        name: 'Play / Jeda',
        body: 'Ada di bar bawah. Host menekan ini untuk memulai atau menghentikan playback seluruh room.',
      },
      {
        name: 'Geser waktu',
        body: 'Slider di bar bawah memindahkan posisi video. Semua peserta ikut pindah, bukan hanya layar host.',
      },
      {
        name: 'CC off',
        body: 'Pilihan subtitle YouTube. Pilih bahasa untuk menampilkan teks, atau CC off untuk mematikannya.',
      },
      {
        name: 'Isi layar',
        body: 'Memperbesar video non-16:9 (misalnya 4:3) agar memenuhi layar tanpa bar hitam di kiri dan kanan.',
      },
      {
        name: 'Volume dan layar penuh',
        body: 'Volume hanya berlaku di perangkatmu sendiri. Ikon panah di kanan memasukkan video ke layar penuh.',
      },
      {
        name: 'Reaksi emoji',
        body: 'Enam emoji di bawah video. Emoji melayang di tengah video dan dilihat semua peserta, tanpa mengganggu playback.',
      },
    ],
  },
  {
    title: 'Panel peserta dan momen',
    intro: 'Di desktop ada di sisi kanan, di HP jadi tab bawah.',
    items: [
      {
        name: 'Sekarang di room',
        body: 'Daftar peserta yang online. Host bisa membisukan, mengeluarkan, atau memulihkan peserta yang salah dikeluarkan.',
      },
      {
        name: 'Tandai Momen',
        body: 'Menyimpan detik penting beserta catatan singkat. Host bisa melompat ke momen itu dengan menekan tandanya.',
      },
      {
        name: 'Momen',
        body: 'Di HP, tab ini menggulir ke daftar momen yang ada di bawah video.',
      },
      {
        name: 'Peserta',
        body: 'Di HP, tab ini membuka daftar peserta dari bawah layar.',
      },
    ],
  },
];

const GUEST_SECTIONS: GuideSection[] = [
  {
    title: 'Kalau kamu peserta (bukan host)',
    intro: 'Playback diatur host, tetapi kamu tetap punya kontrol sendiri.',
    items: [
      {
        name: 'Volume dan layar penuh',
        body: 'Bisa diubah sendiri tanpa memengaruhi peserta lain.',
      },
      {
        name: 'Kirim request tonton',
        body: 'Buka Antrean, cari video di YouTube atau tempel link, lalu tekan Kirim. Host menerima notifikasi dan memilih memutar sekarang atau mengantrekannya.',
      },
      {
        name: 'Chat dan reaksi',
        body: 'Ikut berdiskusi tanpa mengubah playback. Reaksi emoji muncul di video semua orang.',
      },
      {
        name: 'Menandai momen',
        body: 'Peserta boleh menambah catatan momen. Hanya host yang bisa melompat ke detik tersebut.',
      },
    ],
  },
];

/** Renders one guide block as a readable definition list. */
function GuideBlock({ section }: { section: GuideSection }) {
  return (
    <section className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
      <h2 className="text-lg font-extrabold">{section.title}</h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">{section.intro}</p>
      <dl className="mt-4 space-y-3">
        {section.items.map((item) => (
          <div key={item.name} className="rounded-lg border border-[var(--line-subtle)] bg-[var(--bg-void)] px-3.5 py-3">
            <dt className="text-sm font-bold">{item.name}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{item.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Onboarding guide shown right after registration and reachable any time from
 * the dashboard header. Static content, no client state.
 */
export default async function PanduanPage({
  searchParams,
}: {
  searchParams: Promise<{ baru?: string }>;
}) {
  const { baru } = await searchParams;
  const isNew = baru === '1';

  return (
    <div className="min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--line-strong)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="inline-flex items-center gap-2 text-sm font-bold">
            <BookOpen className="h-4 w-4 text-[var(--sync)]" aria-hidden="true" />
            Panduan ArWatcher
          </p>
          <Link
            href="/dashboard"
            className="text-xs font-bold text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)]"
          >
            Ke dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6 sm:py-8">
        {isNew && (
          <section className="panel-card rounded-xl border border-[var(--moment)]/50 bg-[var(--moment-soft)] p-5">
            <h1 className="text-xl font-extrabold">Akun kamu siap.</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              Baca sekali halaman ini supaya tahu fungsi tiap tombol. Setelah itu kamu bisa
              langsung membuat room pertama.
            </p>
            <Link
              href="/dashboard"
              className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--moment)] px-4 text-sm font-bold text-white hover:bg-[var(--moment-strong)]"
            >
              Mulai buat room
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        )}

        <section className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Alur singkat</h2>
          <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li className="flex gap-2">
              <span className="font-bold text-[var(--text-primary)]">1.</span>
              Buat room, beri nama, pilih Privat atau Publik.
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-[var(--text-primary)]">2.</span>
              Pilih video: cari di YouTube, tempel link, atau upload file.
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-[var(--text-primary)]">3.</span>
              Bagikan kode enam karakter. Semua orang nonton di detik yang sama.
            </li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-subtle)] px-2.5 py-1">
              <Users className="h-3.5 w-3.5" aria-hidden="true" /> Host mengatur playback
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-subtle)] px-2.5 py-1">
              <Play className="h-3.5 w-3.5" aria-hidden="true" /> Peserta ikut otomatis
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-subtle)] px-2.5 py-1">
              <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" /> Bisa dari HP
            </span>
          </div>
        </section>

        {DASHBOARD_SECTIONS.map((section) => (
          <GuideBlock key={section.title} section={section} />
        ))}
        {ROOM_SECTIONS.map((section) => (
          <GuideBlock key={section.title} section={section} />
        ))}
        {GUEST_SECTIONS.map((section) => (
          <GuideBlock key={section.title} section={section} />
        ))}

        <section className="panel-card rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Pertanyaan yang sering muncul</h2>
          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-sm font-bold">Kenapa video tidak langsung jalan?</dt>
              <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Browser memblokir suara otomatis sebelum kamu menyentuh halaman. Tekan sekali
                tombol putar, setelah itu video berikutnya jalan sendiri.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold">Bisa pakai video selain YouTube?</dt>
              <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Bisa. Tempel link file .mp4 atau .m3u8, atau upload file MP4, MKV, MOV, atau WEBM
                sampai 3 GiB.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold">Apakah room bisa dibuka lagi?</dt>
              <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Room yang sudah ditutup tersimpan di Riwayat sebagai arsip baca-saja: chat dan
                momen masih terbaca, playback tidak.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold">Siapa yang boleh mengubah playback?</dt>
              <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Hanya host. Peserta tetap bisa mengatur volume, layar penuh, chat, reaksi, dan
                mengirim request video.
              </dd>
            </div>
          </dl>
        </section>

        <p className="pb-6 text-center text-xs text-[var(--text-muted)]">
          Baca juga{' '}
          <Link href="/syarat" className="font-bold underline underline-offset-2">
            Syarat Layanan
          </Link>{' '}
          dan{' '}
          <Link href="/privasi" className="font-bold underline underline-offset-2">
            Kebijakan Privasi
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
