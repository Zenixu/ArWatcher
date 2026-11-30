# ArWatcher — Visual Design Direction

> **Arah:** clean, dark, dan glassmorphism yang tenang.  
> **Prinsip:** video adalah panggung utama; antarmuka hanya membantu orang tetap sinkron, berdiskusi, dan menyimpan momen penting.

Dokumen ini menjadi acuan desain untuk ArWatcher: aplikasi nonton bareng privat dengan kontrol host, chat, antrean tonton, dan **Tandai Momen**. Referensi gambar digunakan untuk suasana—kontras latar gelap, kartu transparan, blur lembut, dan komposisi lega—bukan untuk ditiru secara literal.

---

## 1. Karakter produk

ArWatcher bukan pemutar video biasa. Dalam satu layar, pengguna harus memahami tiga hal dalam hitungan detik:

1. **Apa yang sedang diputar** dan apakah posisi videonya sudah sinkron.
2. **Siapa yang memegang kontrol** (host) dan kondisi koneksi room.
3. **Bagaimana ikut berdiskusi** tanpa menutupi video.

Karakter visual yang diinginkan:

- **Hening dan fokus:** ruang kosong, teks singkat, tidak ada warna menyala di semua elemen.
- **Terhubung:** status sinkron dan kehadiran peserta terasa hidup lewat indikator kecil, bukan notifikasi agresif.
- **Berguna untuk belajar:** penanda momen terlihat sebagai artefak sesi yang bernilai, bukan fitur tambahan tersembunyi.
- **Terpercaya:** kontras tetap tinggi; efek kaca tidak boleh membuat kontrol atau teks sulit dibaca.

### Prinsip keputusan desain

| Prinsip | Penerapan |
| --- | --- |
| Video terlebih dahulu | Player selalu menjadi blok terbesar. Panel pendukung tidak boleh bersaing dengan video. |
| Satu warna, satu arti | Biru = sinkron/koneksi; amber = momen atau aksi utama; hijau = berhasil/online; merah = gangguan atau aksi destruktif. |
| Kaca untuk konteks | Gunakan glass pada header, modal, drawer, dan kartu; jangan gunakan di atas subtitle, kontrol video kritis, atau teks panjang. |
| Status dapat dipindai | Perlihatkan koneksi, peran, dan status host sebagai chip ringkas dengan ikon + teks. Jangan bergantung pada warna saja. |
| Mobile bukan desktop diperkecil | Di ponsel, panel sekunder masuk ke bottom sheet/tab; video tetap di posisi pertama. |

---

## 2. Fondasi visual

### 2.1 Palet warna

Gunakan kanvas biru-kehitaman, bukan hitam datar. Perbedaan tipis antar-lapisan membuat efek kaca terasa alami tanpa kehilangan kedalaman.

| Token | Nilai | Fungsi |
| --- | --- | --- |
| `--bg-void` | `#060914` | Latar terluar / body |
| `--bg-canvas` | `#0A1020` | Latar halaman dan area di belakang konten |
| `--bg-raised` | `#111A2D` | Permukaan solid saat blur tidak tersedia |
| `--glass` | `rgb(20 30 51 / 72%)` | Kartu kaca standar |
| `--glass-strong` | `rgb(17 26 45 / 88%)` | Header, modal, atau panel yang berisi form |
| `--line-subtle` | `rgb(226 232 240 / 10%)` | Garis pembatas tenang |
| `--line-glass` | `rgb(255 255 255 / 16%)` | Tepi atas/samping kartu kaca |
| `--text-primary` | `#F8FAFC` | Judul dan nilai penting |
| `--text-secondary` | `#B8C4D9` | Isi dan label |
| `--text-muted` | `#77839B` | Metadata dan placeholder |
| `--sync` | `#7DD3FC` | Status sinkron, fokus, dan aksi sekunder penting |
| `--moment` | `#FBBF24` | Tandai Momen, marker timeline, CTA utama |
| `--success` | `#6EE7B7` | Terhubung, berhasil, aktif |
| `--danger` | `#FDA4AF` | Terputus, error, tutup room |

**Aturan kontras:** teks utama memakai `--text-primary`; teks panjang tidak boleh diletakkan pada kaca dengan opacity di bawah 70%. Untuk tombol warna terang (`--sync`, `--moment`, `--success`), gunakan teks `#07111F`, bukan putih. Semua pasangan teks dan latar harus memenuhi kontras WCAG AA minimum.

### 2.2 Atmosfer latar

Latar tidak perlu gambar besar. Bentuk cahaya yang abstrak cukup untuk memberi kedalaman dan menjaga loading cepat.

```css
background:
  radial-gradient(52rem 32rem at -10% -12%, rgb(96 165 250 / 14%), transparent 62%),
  radial-gradient(42rem 28rem at 110% 8%, rgb(167 139 250 / 12%), transparent 60%),
  radial-gradient(34rem 24rem at 50% 108%, rgb(14 165 233 / 8%), transparent 70%),
  var(--bg-void);
```

- Tampilkan ambient glow pada landing, dashboard, login, dan settings.
- Di halaman room aktif, turunkan opacity glow agar perhatian tetap pada video.
- Jangan gunakan tekstur ramai, noise bergerak, atau gradient yang melewati area subtitle.

### 2.3 Glass surface

```css
.glass {
  background: linear-gradient(135deg, rgb(255 255 255 / 10%), rgb(255 255 255 / 4%));
  border: 1px solid var(--line-glass);
  box-shadow: 0 20px 48px rgb(0 0 0 / 28%), inset 0 1px 0 rgb(255 255 255 / 8%);
  backdrop-filter: blur(18px) saturate(130%);
  -webkit-backdrop-filter: blur(18px) saturate(130%);
}
```

- Radius kartu besar: `20px`; kartu kecil/chip: `12px`; tombol bulat: `999px`.
- Satu halaman cukup memakai dua kekuatan kaca: standar dan kuat. Jangan menaikkan blur untuk membedakan hierarki.
- Sediakan fallback `--bg-raised` bila `backdrop-filter` tidak didukung atau pengguna memilih mengurangi transparansi.
- Player video sendiri memakai permukaan **opaque** `#02050B`, agar visual film, subtitle, dan overlay tetap tajam.

### 2.4 Tipografi, jarak, dan ikon

| Elemen | Spesifikasi |
| --- | --- |
| Font UI | `Geist` atau `ui-sans-serif, system-ui` sebagai fallback |
| Kode room & waktu | `ui-monospace, SFMono-Regular, Menlo, monospace` |
| H1 landing | 40/48 desktop, 32/40 mobile, weight 700 |
| H2 halaman | 24/32, weight 650–700 |
| Judul panel | 15/20, weight 650 |
| Body | 14/22 desktop, 14/21 mobile |
| Metadata | 12/16; jangan turun di bawah 12px untuk informasi penting |
| Sistem spasi | kelipatan 4: `4, 8, 12, 16, 24, 32, 48, 64` |
| Ikon | Lucide, stroke 1.75–2px; selalu punya label atau `aria-label` |

Gunakan huruf kapital hanya untuk label mikro seperti `LIVE`, `HOST`, atau kategori. Kode room memakai letter-spacing yang lebar, sedangkan seluruh kalimat memakai sentence case bahasa Indonesia.

---

## 3. Arsitektur layar

### 3.1 Struktur global

```text
Desktop
┌─────────────────────── App header / room header ───────────────────────┐
│ logo · konteks                         status · aksi kontekstual       │
├────────────────────────────────────────────────────────────────────────┤
│ konten utama                                                      24 px │
└────────────────────────────────────────────────────────────────────────┘

Mobile
┌────────────────────────────────────────────────────────────────────────┐
│ compact header: kembali · kode room · status                            │
├────────────────────────────────────────────────────────────────────────┤
│ konten utama                                                           │
├────────────────────────────────────────────────────────────────────────┤
│ aksi cepat / tab panel                                                 │
└────────────────────────────────────────────────────────────────────────┘
```

- Lebar konten dashboard: maksimum `1152px` (`max-w-6xl`).
- Lebar room desktop: maksimum `1344px` (`max-w-7xl`).
- Gutter: `16px` di mobile, `24px` tablet, `32px` desktop.
- Header kaca lengket di atas (`sticky`, `top-0`, `z-40`) dengan latar `--glass-strong`; tinggi target `64–72px`.

### 3.2 Dashboard — `/dashboard`

Dashboard seharusnya terasa seperti lobi pribadi, bukan halaman form admin.

```text
┌───────────────────────────────────────────────────────────────┐
│ ArWatcher                                  avatar / Settings   │
├───────────────────────────────────────────────────────────────┤
│ badge: PRIVATE WATCH · LIVE SYNC                              │
│ Nonton bersama. Tetap sinkron. Momen penting tidak lewat.     │
│ [ + Buat room ]                         [ # Gabung kode ]     │
├───────────────────────────┬───────────────────────────────────┤
│ Buat room                 │ Gabung room                       │
│ URL / upload / legalitas  │ input 6 digit + tombol masuk      │
├───────────────────────────┴───────────────────────────────────┤
│ Room terakhir   [filter: Semua / Aktif / Arsip]                │
│  thumbnail · judul · status ·  momen · peserta · buka          │
└───────────────────────────────────────────────────────────────┘
```

- Hero ringkas, maksimal dua kalimat; tambahkan chip `Host-only sync`, `Catatan ekspor`, `Room privat`.
- Kedua aksi utama memakai kartu kaca. `Buat room` menggunakan amber sebagai CTA; `Gabung room` memakai biru sebagai CTA.
- Ganti daftar riwayat berbasis garis dengan **kartu baris** yang mempunyai thumbnail/placeholder video kecil, judul atau kode room, status, metadata momen, dan aksi tunggal.
- Tambahkan empty state dengan ikon film redup, bukan hanya teks: “Belum ada sesi. Buat room untuk mulai nonton bersama.”

### 3.3 Room aktif — `/room/[code]`

Ini adalah layar terpenting. Di desktop, gunakan grid 8/4 agar player dominan dan panel diskusi tetap mudah diakses.

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ ← Beranda  [KODE ROOM] [Private] [Host/Guest]     ● Sinkron  [Salin] [⋯] │
├───────────────────────────────────────────────────┬──────────────────────┤
│                                                   │  Sekarang di room    │
│                 VIDEO PLAYER 16:9                 │  6 peserta online    │
│          judul · kontrol · marker di timeline      │  ──────────────────  │
│                                                   │  Tandai Momen        │
├───────────────────────────────────────────────────┤  07:38 Diskusi ...   │
│  Reactions     |     Antrean tonton                │  12:21 Contoh ...    │
│  [♥] [👏] ...  |     now / next / request          │  [Lihat semua]       │
├───────────────────────────────────────────────────┤  ──────────────────  │
│  Chat room (dapat diciutkan; pada mobile: sheet)  │  Chat / Peserta tabs │
└───────────────────────────────────────────────────┴──────────────────────┘
```

**Urutan prioritas desktop**

1. Header room: kembali, kode, nama room, peran, status sinkron, salin link, menu pengaturan.
2. Player 16:9 dengan metadata media di bawah kiri dan status sinkron di bawah kanan.
3. Sidebar: ringkasan peserta, daftar momen, lalu antrean.
4. Chat di bawah player; dapat diminimalkan menjadi tombol mengambang.
5. Reaksi menjadi rail kecil di bawah player, tidak menutupi subtitle.

**Status sinkron**

- `Mengikuti host` → chip biru dengan ikon gelombang / `Wifi`.
- `Sinkron` → titik hijau kecil + teks “Sinkron dengan host”.
- `Menyesuaikan laju` → chip biru dengan teks jelas; jangan tampilkan angka teknis kecuali mode detail dibuka.
- `Host terputus` → banner amber dengan ikon radio dan CTA “Coba sambungkan ulang”. Jika playback dipause, tulis alasannya secara eksplisit.
- `Koneksi terputus` → chip merah muda; jangan gunakan modal yang menghalangi player.

**Kontrol player**

- Host melihat play/pause, progress bar, timestamp, volume, subtitle, fullscreen, dan penanda di timeline.
- Guest melihat progress bar yang jelas namun non-interaktif, label “Dikontrol host”, tombol `Resync`, volume lokal, subtitle, dan fullscreen.
- Gunakan waktu `00:00 / 00:00` monospaced. Marker momen adalah garis amber 2px dengan tooltip judul catatan.
- Hindari glass transparan tepat di atas subtitle; gunakan gradient hitam `80% → 0%` pada bagian bawah video ketika kontrol aktif.

### 3.4 Mobile room

Pada layar di bawah `768px`, jangan menaruh sidebar di bawah player sebagai daftar panjang. Gunakan panel pilihan yang sama tinggi dan mudah dijangkau ibu jari.

```text
┌──────────────────────────────┐
│ ←  DEMK42        ● Sinkron   │
├──────────────────────────────┤
│        VIDEO 16:9            │
│ [resync]        [fullscreen] │
├──────────────────────────────┤
│ reactions    Tandai momen    │
├──────────────────────────────┤
│  Chat      Momen    Antrean  │  ← membuka bottom sheet
└──────────────────────────────┘
```

- Gunakan compact header setinggi 56px. Kode room menjadi judul; aksi sekunder ada di menu `⋯`.
- Chat, Momen, Antrean, dan Peserta membuka bottom sheet setinggi `70–85vh`; satu panel saja aktif pada satu waktu.
- Tombol `Tandai momen` adalah aksi utama yang lebar dan selalu tampak di bawah player; input catatan dibuka di sheet, bukan modal kecil.
- Area sentuh minimal `44×44px`; jangan mengandalkan hover.
- Saat fullscreen, sembunyikan semua chrome aplikasi dan kembalikan ke state sebelumnya saat keluar.

### 3.5 Arsip room

Mode baca-saja harus terasa seperti **catatan sesi**, bukan room rusak.

- Header menampilkan chip `Arsip` dan tanggal sesi.
- Gantikan player aktif dengan cover media statis, durasi, dan ringkasan: jumlah peserta, jumlah momen, jumlah pesan.
- Utamakan timeline `Tandai Momen`; setiap item menampilkan waktu, catatan, dan nama pembuat.
- Chat tetap dapat dibaca dengan filter/cari sederhana bila datanya banyak.
- CTA utama: `Ekspor Markdown`; CTA sekunder: `Ekspor JSON`. Jangan tampilkan kontrol sync, reaksi, atau input chat.

### 3.6 Login dan pengaturan

- Form login/register berada dalam satu kartu kaca kuat berlebar maksimum `440px`, dengan headline singkat dan indikator keamanan sesi.
- Pengaturan memakai grouped cards: **Profil**, **Tampilan & aksesibilitas**, **Keamanan sesi**. Jangan satu form panjang.
- Opsi ukuran teks dan kurangi animasi bersifat previewable serta harus mengubah tampilan seketika sebelum disimpan.
- Aksi destruktif seperti `Cabut semua sesi` dan `Tutup room` menggunakan panel konfirmasi solid, bukan transparan.

---

## 4. Sistem komponen

### Kartu

| Tipe | Pemakaian | Spesifikasi |
| --- | --- | --- |
| `GlassCard` | form, panel, sheet | kaca standar, radius 20px, padding 16–24px |
| `StrongGlassCard` | login, modal, pengaturan room | kaca kuat, blur 20px, shadow lebih dalam |
| `MediaCard` | video/thumbnail | latar opaque, radius 16px, overflow hidden |
| `StatusCard` | host putus/error/arsip | warna semantik opacity rendah + border semantik |

### Tombol dan input

| Komponen | Gaya |
| --- | --- |
| Primary | latar amber, teks gelap; hanya satu CTA utama per konteks |
| Sync / secondary primary | latar biru muda, teks gelap; misalnya `Gabung room` atau `Resync` |
| Secondary | kaca ringan + border, teks utama |
| Ghost | tanpa latar, teks sekunder; untuk aksi tersier |
| Danger | rose redup; butuh konfirmasi untuk aksi yang tidak bisa dibatalkan |
| Input | latar `rgb(2 6 23 / 72%)`, border halus, tinggi min. 44px, focus ring biru 2px |

- Keadaan disabled menurunkan opacity ke `45%` dan mempertahankan teks yang menjelaskan alasan ketika relevan (misalnya “Host yang mengontrol playback”).
- Loading mengganti ikon dengan spinner tetapi mempertahankan lebar tombol agar layout tidak bergeser.
- Error ditampilkan dekat field yang bermasalah; banner global hanya untuk koneksi atau kegagalan tingkat room.

### Chip dan badge

- Gunakan bentuk pill hanya untuk metadata pendek: `Host`, `Guest`, `Private`, `MP4`, `Sinkron`.
- Maksimal tiga chip yang terlihat bersamaan di header; sisanya masuk ke menu atau baris kedua.
- Tambahkan ikon atau kata status, bukan titik warna semata.

### Tandai Momen

Fitur pembeda ArWatcher harus mempunyai visual sendiri:

- Tombol utama: ikon bookmark + `Tandai momen` + timestamp live, contoh `07:38`.
- Form singkat: label “Apa yang perlu diingat?” dan batas 120 karakter yang terlihat.
- Daftar memakai garis waktu vertikal amber redup; waktu berada di kolom tetap agar mudah dipindai.
- Host dapat melihat affordance `Lompat ke momen`; guest melihat item tanpa kesan bahwa mereka dapat mengubah posisi video.
- Jika belum ada marker: “Belum ada momen tersimpan. Tandai bagian yang ingin dibahas lagi.”

### Antrean dan peserta

- Antrean memiliki tiga segmen yang eksplisit: `Diputar`, `Berikutnya`, `Request`.
- Setiap request menampilkan sumber video, pengirim, dan status; aksi host `Putar sekarang`, `Berikutnya`, `Tolak` harus berurutan dan tidak hanya berupa ikon.
- Daftar peserta menampilkan avatar inisial, nama, label Host, dan status online. Aksi mute/kick disimpan di menu per peserta untuk menghindari antarmuka moderator yang berisik.

---

## 5. Interaksi dan motion

Motion harus memperjelas perpindahan status, bukan menjadi dekorasi.

| Interaksi | Gerakan |
| --- | --- |
| Hover kartu/tombol | naik `1–2px` atau border sedikit lebih terang, 160ms `ease-out` |
| Bottom sheet | masuk dari bawah, 220ms `cubic-bezier(.2,.8,.2,1)` |
| Reaksi emoji | naik dan memudar maksimum 700ms; batasi jumlah bersamaan |
| Marker baru | pulse amber satu kali, 300ms |
| Koneksi berubah | chip crossfade 160ms; tidak memakai shake |

- Ikuti `prefers-reduced-motion` dan pengaturan ArWatcher **Kurangi animasi**: hapus lift, floating reaction, dan transisi non-esensial; status tetap berubah langsung.
- Jangan memutar animasi secara terus menerus kecuali indikator koneksi/loading yang benar-benar aktif.
- Toast untuk aksi kecil (`Link disalin`, `Momen disimpan`) berada di bawah kanan desktop dan tepat di atas tab panel mobile; hilang otomatis setelah 3–4 detik serta tidak menutupi kontrol video.

---

## 6. Aksesibilitas dan konten

- Semua fungsi dapat dijangkau keyboard; fokus terlihat dengan ring `2px` biru muda dan offset `2px`.
- Gunakan elemen native (`button`, `input`, `dialog`) dan label yang eksplisit. Ikon tanpa teks wajib punya `aria-label`.
- Jangan menonaktifkan tombol guest tanpa penjelasan; gunakan teks seperti **“Playback dikontrol host”**.
- Status koneksi, host putus, upload, dan error memakai `role="status"`/`role="alert"` sesuai tingkat urgensi.
- Subtitle tetap berada di atas video dan ukuran mengikuti pengaturan pengguna. Jaga area bawah video bersih dari reaction rail atau toast.
- Bahasa antarmuka bersifat singkat dan membantu: `Mengikuti host`, `Momen tersimpan`, `Host terputus — pemutaran dijeda`, bukan istilah teknis seperti `drift correction`.

---

## 7. Panduan implementasi di basis kode saat ini

Dokumen ini dirancang agar dapat diterapkan bertahap tanpa mengubah perilaku real-time ArWatcher.

| Area saat ini | Arah penerapan |
| --- | --- |
| `app/globals.css` | Definisikan token warna, surface glass, fallback tanpa blur, focus ring, dan ambient background. Pertahankan dukungan reduced motion yang sudah ada. |
| `components/HomeDashboard.tsx` | Ubah header dan dua form menjadi app shell + `GlassCard`; perjelas hero, riwayat, empty state, dan aksi buat/gabung. |
| `components/RoomClient.tsx` | Susun ulang ke grid player/sidebar di desktop serta tab/bottom sheet di mobile. Pertahankan state sync dan hak host/guest yang ada. |
| `components/VideoPlayer.tsx` | Jadikan area video opaque; gunakan overlay kontrol ber-gradient, marker amber, dan panel guest yang jelas. |
| `components/ChatPanel.tsx` | Terapkan panel kaca hanya di luar area player; di mobile gunakan sebagai isi bottom sheet. |
| `components/MomentMarker.tsx` | Bangun timeline amber, timestamp monospaced, empty state, dan affordance host untuk lompat ke momen. |
| `components/MediaRequestPanel.tsx` & `ParticipantList.tsx` | Kelompokkan informasi ke segmen/tab agar sidebar tidak terasa seperti daftar panjang. |
| `components/SettingsClient.tsx` | Terapkan kartu kelompok dan preview setting aksesibilitas. |

### Urutan pengerjaan yang disarankan

1. Terapkan token dan primitive (`GlassCard`, button, input, chip, status banner) di `globals.css` dan komponen kecil.
2. Perbarui dashboard dan login agar karakter visual baru langsung terasa.
3. Bangun ulang layout room responsif; validasi terlebih dahulu status sinkron, host-only, dan fullscreen guest.
4. Poles panel momen, antrean, peserta, lalu mode arsip.
5. Uji kontras, keyboard, reduced motion, dan viewport 360px, 768px, 1024px, serta 1440px.

---

## 8. Checklist penerimaan desain

- [ ] Video masih elemen terbesar di setiap ukuran layar.
- [ ] Pengguna dapat membaca peran, status sync, dan kondisi host tanpa membuka panel tambahan.
- [ ] Tampilan kaca memiliki fallback solid dan teks tetap kontras.
- [ ] Semua tombol/interaksi utama mempunyai target sentuh minimal 44px.
- [ ] Subtitle, toast, reaction, dan kontrol player tidak saling bertabrakan.
- [ ] Guest memahami bahwa play/pause/seek dikontrol host dan tetap menemukan `Resync`.
- [ ] `Tandai Momen` mudah ditemukan dalam satu langkah dari player.
- [ ] Mode arsip terasa seperti dokumentasi sesi yang bermanfaat, bukan halaman yang dinonaktifkan.
- [ ] Reduced motion dan ukuran teks pengguna dihormati.
- [ ] Tidak ada efek blur, gradient, atau warna yang dipakai semata-mata untuk dekorasi sampai mengurangi keterbacaan.

