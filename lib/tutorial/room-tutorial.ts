/**
 * Definisi dan logika penanda tutorial di dalam room.
 *
 * Tutorial tampil perlahan satu-satu sebagai coach-mark di atas tombol asli,
 * bukan tur panjang di awal login. Isinya berbeda untuk host dan tamu, dengan
 * bahasa awam. Penanda "sudah pernah ditampilkan" disimpan di localStorage
 * per pengguna; tidak ada perubahan skema database.
 */

export type TutorialRole = 'host' | 'guest';

export type TutorialStep = {
  /** Id stabil petunjuk, dipakai sebagai penanda di localStorage. */
  id: string;
  /** Nilai atribut data-tour pada elemen target (boleh lebih dari satu token). */
  target: string;
  title: string;
  body: string;
};

export const HOST_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'host-code',
    target: 'code',
    title: 'Ini kode room-mu',
    body: 'Bagikan kode enam karakter ini (atau tombol Salin Link) ke teman. Mereka memasukkannya untuk masuk ke room ini. Tanpa kode, room privatmu tidak bisa dimasuki orang lain.',
  },
  {
    id: 'host-controls',
    target: 'controls',
    title: 'Kamu yang pegang kontrol',
    body: 'Sebagai host, hanya kamu yang bisa play, pause, dan lompat waktu di pemutar ini. Semua peserta otomatis mengikuti posisimu, jadi tidak ada yang ketinggalan adegan.',
  },
  {
    id: 'host-media',
    target: 'media',
    title: 'Tambah yang mau ditonton',
    body: 'Lewat tombol Antrean kamu bisa mencari atau menempel link YouTube, dan upload file lokal (MP4/WebM/MKV) sampai 3 GB. Video yang kamu pilih langsung tampil untuk semua peserta.',
  },
  {
    id: 'host-moment',
    target: 'moment',
    title: 'Tandai Momen',
    body: 'Ada adegan penting? Tandai detiknya di panel Momen dan beri catatan. Semua peserta melihat daftar momen yang sama, dan host bisa langsung melompat ke detik itu.',
  },
  {
    id: 'host-chat',
    target: 'chat',
    title: 'Chat dan reaksi',
    body: 'Ngobrol dan kirim reaksi dari tombol Chat sambil video tetap jalan, tanpa perlu keluar room.',
  },
  {
    id: 'host-queue',
    target: 'queue',
    title: 'Antrean tonton',
    body: 'Susun video berikutnya di Antrean, termasuk menerima atau menolak permintaan tamu. Selesai satu video, lanjut otomatis ke berikutnya.',
  },
  {
    id: 'host-leave',
    target: 'leave',
    title: 'Tutup Room',
    body: 'Kalau sudah selesai, tutup room dari tombol ini. File upload lokal di room ini akan dihapus otomatis.',
  },
];

export const GUEST_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'guest-controls',
    target: 'controls',
    title: 'Kamu mengikuti host',
    body: 'Play, pause, dan lompat waktu diatur host, jadi posisimu selalu sama dengan semua peserta. Kontrol pemutar memang terkunci untuk tamu — itu normal, bukan error.',
  },
  {
    id: 'guest-chat',
    target: 'chat',
    title: 'Chat dan reaksi',
    body: 'Kamu tetap bisa ngobrol dan kirim reaksi kapan saja dari tombol Chat, tanpa mengganggu video yang sedang jalan.',
  },
  {
    id: 'guest-moment',
    target: 'moment',
    title: 'Tandai Momen',
    body: 'Tandai adegan yang menurutmu penting di panel Momen. Momenmu tersimpan di room dan ikut terbaca saat room dibuka lagi sebagai arsip.',
  },
  {
    id: 'guest-queue',
    target: 'queue',
    title: 'Minta video berikutnya',
    body: 'Usulkan video lewat Antrean. Host yang memutuskan diterima atau tidak dan urutan putarnya.',
  },
  {
    id: 'guest-leave',
    target: 'leave',
    title: 'Keluar room',
    body: 'Keluar kapan saja lewat tombol kembali ini. Room dan peserta lain tidak terpengaruh.',
  },
];

/** Langkah tutorial untuk peran tertentu, dalam urutan tampil. */
export function tutorialStepsForRole(role: TutorialRole): readonly TutorialStep[] {
  return role === 'host' ? HOST_TUTORIAL_STEPS : GUEST_TUTORIAL_STEPS;
}

/**
 * Kunci localStorage penanda tutorial, terpisah per pengguna.
 * Versi v2: penanda v1 bisa teracun bug lama (petunjuk ditandai seen padahal
 * tidak pernah tampil), jadi kunci lama sengaja ditinggalkan tanpa migrasi
 * agar semua pengguna melihat tutorial lagi sekali dengan awal yang bersih.
 */
export function tutorialStorageKey(userId: string | null | undefined): string {
  return `arwatcher:tutorial:v2:${userId?.trim() ? userId.trim() : 'umum'}`;
}

/** Kunci localStorage kartu sapaan dashboard, terpisah per pengguna (v2, lihat di atas). */
export function welcomeStorageKey(userId: string | null | undefined): string {
  return `arwatcher:welcome:v2:${userId?.trim() ? userId.trim() : 'umum'}`;
}

/**
 * Membaca daftar id petunjuk yang sudah ditampilkan dari nilai localStorage.
 * Nilai rusak atau bukan array JSON dianggap belum ada yang ditampilkan.
 */
export function parseSeenStepIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

/**
 * Petunjuk berikutnya yang belum pernah ditampilkan, atau null bila habis.
 *
 * `skippedIds` adalah petunjuk yang dilewati hanya untuk sesi ini (mis.
 * targetnya tidak ditemukan di layout saat ini). Petunjuk seperti itu TIDAK
 * boleh ikut ditandai seen secara permanen: ia belum pernah tampil, jadi
 * kunjungan berikutnya harus mencobanya lagi.
 */
export function nextUnseenStep(
  steps: readonly TutorialStep[],
  seenIds: readonly string[],
  skippedIds: readonly string[] = [],
): TutorialStep | null {
  const seen = new Set(seenIds);
  const skipped = new Set(skippedIds);
  return steps.find((step) => !seen.has(step.id) && !skipped.has(step.id)) ?? null;
}

/** Menandai satu petunjuk sebagai sudah ditampilkan (tanpa duplikat). */
export function markStepSeen(seenIds: readonly string[], stepId: string): string[] {
  return seenIds.includes(stepId) ? [...seenIds] : [...seenIds, stepId];
}

/** Menandai semua petunjuk peran ini sebagai sudah ditampilkan (Lewati semua). */
export function markAllStepsSeen(
  steps: readonly TutorialStep[],
  seenIds: readonly string[],
): string[] {
  return steps.reduce<string[]>((acc, step) => markStepSeen(acc, step.id), [...seenIds]);
}

/** Lebar maksimum kartu petunjuk; di layar sempit mengikuti viewport. */
export const TUTORIAL_CARD_MAX_WIDTH = 340;
/** Jarak minimum kartu/ring dari tepi viewport. */
export const TUTORIAL_VIEWPORT_MARGIN = 12;
/** Jarak antara ring sorotan dan kartu petunjuk. */
export const TUTORIAL_CARD_GAP = 12;
/** Ruang napas ring di sekeliling elemen target. */
export const TUTORIAL_RING_PADDING = 6;

export type TutorialRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type TutorialPlacement = {
  cardWidth: number;
  cardLeft: number;
  cardTop: number;
  /** Kartu diletakkan di bawah atau di atas target. */
  side: 'below' | 'above';
};

/** Lebar kartu untuk lebar viewport tertentu (320px sampai layar lebar). */
export function tutorialCardWidth(viewportWidth: number): number {
  return Math.max(0, Math.min(TUTORIAL_CARD_MAX_WIDTH, viewportWidth - TUTORIAL_VIEWPORT_MARGIN * 2));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Posisi kartu petunjuk untuk target dan viewport tertentu.
 *
 * Kartu diletakkan di bawah target bila muat, kalau tidak di atasnya; bila
 * dua-duanya sempit (target besar seperti pemutar, atau layar pendek),
 * dipilih sisi dengan ruang lebih besar lalu posisi dijepit ke dalam
 * viewport supaya kartu tidak pernah overflow dan sebisa mungkin tidak
 * menutupi target. `cardHeight` adalah tinggi kartu terukur, bukan tebakan.
 */
export function computeTutorialPlacement(input: {
  target: TutorialRect;
  cardHeight: number;
  viewportWidth: number;
  viewportHeight: number;
}): TutorialPlacement {
  const { target, cardHeight, viewportWidth, viewportHeight } = input;
  const margin = TUTORIAL_VIEWPORT_MARGIN;
  const gap = TUTORIAL_CARD_GAP;
  const ringTop = target.top - TUTORIAL_RING_PADDING;
  const ringBottom = target.top + target.height + TUTORIAL_RING_PADDING;

  const cardWidth = tutorialCardWidth(viewportWidth);
  const cardLeft = clamp(target.left, margin, viewportWidth - cardWidth - margin);

  const spaceBelow = viewportHeight - margin - (ringBottom + gap);
  const spaceAbove = ringTop - gap - margin;
  const side: 'below' | 'above' =
    spaceBelow >= cardHeight || spaceBelow >= spaceAbove ? 'below' : 'above';
  const rawTop = side === 'below' ? ringBottom + gap : ringTop - gap - cardHeight;
  const cardTop = clamp(rawTop, margin, viewportHeight - cardHeight - margin);

  return { cardWidth, cardLeft, cardTop, side };
}
