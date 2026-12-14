# ArWatcher — Nonton Bareng Privat yang Tetap Sinkron

**ArWatcher** adalah aplikasi web nonton bareng berbasis *room* privat. Satu orang menjadi **host** dan memegang kendali *play*, *pause*, dan *seek*; semua peserta lain mengikuti posisi video yang sama secara otomatis. Tidak ada lagi adegan yang terlewat karena ada yang tertinggal beberapa detik, dan tidak perlu lagi saling menunggu aba-aba "play sekarang" di grup chat.

- **Web Aplikasi (Live):** https://arwatcher.aruthtales.my.id
- **Panduan Pengguna:** https://arwatcher.aruthtales.my.id/panduan

> ArWatcher adalah aplikasi web responsif — cukup buka dari browser laptop maupun HP, tanpa instalasi aplikasi tambahan.

---

## Skenario Demo Cepat untuk Juri (±2 Menit)

Ingin langsung menguji sinkronisasi dan fitur inti ArWatcher? Ikuti alur singkat ini:

1. **Buka aplikasi live** di https://arwatcher.aruthtales.my.id, lalu **daftar atau masuk** dengan email + password, atau dengan akun Google.
2. **Buat room baru** dari dashboard. Kamu menjadi host dan menerima **kode room 6 karakter** (tanpa karakter ambigu `0/O/1/I`).
3. **Bagikan kode tersebut** ke peserta lain. Peserta membuka aplikasi, memilih **Gabung room**, lalu memasukkan kodenya — atau memilih room dari daftar **Room publik** bila room dibuat publik.
4. **Tambahkan media**: cari/tempel video YouTube, atau *upload* file lokal (MP4/M4V/MOV/MKV/WebM, maks 3 GB) beserta subtitle `.srt`/`.vtt` bila ada.
5. **Putar video sebagai host.** Tekan *play*, *pause*, atau lompat waktu — semua peserta mengikuti di detik yang sama. Peserta tidak bisa mengubah posisi *playback* sendiri.
6. **Tandai momen penting** dengan fitur **Tandai Momen**, ngobrol lewat **chat**, kirim **reaksi emoji**, dan susun video berikutnya di **antrean tonton**.
7. **Pengguna baru tidak perlu bingung**: kartu sambutan di dashboard dan tutorial *coach-mark* bertahap di dalam room (berbeda untuk host dan tamu) memperkenalkan setiap tombol satu per satu.

---

## Cara Kerja Sinkronisasi

Sinkronisasi adalah inti ArWatcher. Prinsipnya:

1. **Kontrol Host Tunggal (*Host-Only Control*)** Hanya host yang dapat menjalankan `play`, `pause`, dan `seek`. Otorisasi ini ditegakkan di server, bukan sekadar disembunyikan di tampilan, sehingga peserta tidak bisa menggeser posisi video peserta lain.
2. **Estimasi Clock Offset Gaya NTP** Setiap klien mengukur selisih jamnya terhadap server lewat beberapa sampel *round-trip time* (RTT) melalui Socket.io dan memakai sampel RTT terkecil sebagai acuan. Dengan begitu, perintah host diterjemahkan ke posisi video yang sama di semua perangkat, apa pun perbedaan jam lokalnya.
3. **Koreksi Drift Adaptif** Selisih kecil dikoreksi halus lewat penyesuaian `playbackRate`; selisih besar dikoreksi dengan `seek`. *Heartbeat* posisi berjalan tiap 3 detik secara *in-memory*, tanpa menulis ke database di setiap detak.
4. **Auto-Pause Saat Host Terputus** Bila koneksi host terputus lebih dari 5 detik, room dijeda otomatis untuk semua peserta, dan dilanjutkan kembali saat host tersambung.
5. **Satu Room Aktif per Host, Kedaluwarsa 24 Jam** Setiap host hanya memiliki satu room aktif. Room tetap dapat dibuka kembali hingga 24 jam setelah kunjungan terakhir, lalu kedaluwarsa.

```mermaid
sequenceDiagram
    participant H as Host
    participant S as Server Socket.io
    participant G as Peserta (Guest)
    H->>S: play / pause / seek (posisi + timestamp server)
    S->>G: broadcast perintah + clock offset
    G->>G: koreksi drift (playbackRate / seek)
    Note over H,G: Semua peserta di detik yang sama
    H--xS: koneksi host terputus > 5 detik
    S->>G: auto-pause untuk semua peserta
```

---

## Fitur Lengkap

| Fitur | Halaman / Route | Kegunaan |
| --- | --- | --- |
| **Landing Publik** | `/` | Perkenalan aplikasi, keunggulan fitur, dan jalan masuk untuk membuat atau menggabungi room. |
| **Masuk & Daftar** | `/login` | Register/login email + password atau Google OAuth, sesi cookie `httpOnly`. |
| **Dashboard** | `/dashboard` | Buat room baru, gabung memakai kode, jelajahi room publik, dan lihat riwayat room. |
| **Room Nonton Bareng** | `/room/[code]` | Player tersinkron, kontrol host, chat, reaksi, antrean, dan penanda momen dalam satu layar. |
| **Kode Room 6 Karakter** | `/dashboard`, `/room/[code]` | Kode tanpa karakter ambigu (`0/O/1/I`) agar mudah dibacakan dan diketik ulang. |
| **YouTube Terintegrasi** | `/room/[code]` | Cari dan pilih video YouTube dari *picker* di dalam room (host memutar langsung, tamu mengirim *request*), diputar lewat YouTube IFrame API. |
| **Caption Terjemahan Per Pengguna** | `/room/[code]` | Pemilih bahasa subtitle YouTube (CC mati + 15 bahasa) yang berlaku per pengguna, host maupun tamu, tanpa memuat ulang iframe. |
| **Upload File Lokal** | `/room/[code]` | Upload MP4/M4V/MOV/MKV/WebM maks 3 GB; MKV/MOV di-*remux* ke MP4 dengan ffmpeg tanpa *transcode* video. Subtitle `.srt`/`.vtt` ikut tersinkron. |
| **Tandai Momen** | `/room/[code]` | Penanda *timestamp* untuk adegan penting; dapat diubah/dihapus oleh pembuatnya atau host. |
| **Chat & Reaksi Emoji** | `/room/[code]` | Ngobrol *real-time* dan kirim reaksi emoji melayang tanpa keluar dari room. |
| **Antrean Tonton** | `/room/[code]` | Tamu mengusulkan video (URL, pilihan katalog, atau upload); host mengatur urutan "Putar sekarang", "Berikutnya", atau "Tolak". Video berikutnya diputar otomatis. |
| **Room Publik & Privat** | `/dashboard` | Room publik tampil di dashboard semua pengguna; room privat hanya bisa dimasuki dengan kode. |
| **Tutorial Bertahap** | `/dashboard`, `/room/[code]` | Kartu sambutan sekali tampil dan petunjuk *coach-mark* satu per satu di dalam room, dengan isi berbeda untuk host dan tamu; dapat diputar ulang dari tombol bantuan. |
| **Moderasi Host** | `/room/[code]` | Host dapat membisukan chat, mengeluarkan peserta, mengatur izin *request*, dan menutup room. |
| **Pengaturan** | `/settings` | Profil, tema gelap/terang, ukuran teks/subtitle, kurangi animasi, ganti password, dan cabut semua sesi. |
| **Panduan, Privasi & Syarat** | `/panduan`, `/privasi`, `/syarat` | Panduan penggunaan serta halaman kebijakan privasi dan syarat layanan. |
| **Health Check** | `/api/health` | Memeriksa kesehatan web, database, dan server socket untuk pemantauan deployment. |

---

## Arsitektur Sistem & Struktur Direktori

```mermaid
flowchart LR
    B["Browser<br/>Laptop & HP"] --> WEB["Next.js 16 · React 19 · TypeScript<br/>Tailwind CSS v4"]
    B <--> SOCK["Server Socket.io<br/>sinkronisasi real-time"]
    WEB --> DB[("PostgreSQL<br/>via Prisma 7")]
    SOCK --> DB
    WEB --> FF["ffmpeg<br/>remux MKV/MOV ke MP4"]
    WEB --> YT["YouTube IFrame API<br/>+ caption per pengguna"]
```

- **Frontend & API**: Next.js 16 (App Router), React 19, TypeScript *strict*, Tailwind CSS v4, Motion, dan Three.js untuk hero landing.
- **Real-time**: server Socket.io terpisah (port 3001) untuk sinkronisasi *playback*, chat, reaksi, dan antrean.
- **Database**: PostgreSQL diakses lewat Prisma 7 (pengguna, room, peserta, momen, antrean, pesan).
- **Media lokal**: upload disimpan sementara di disk server, di-*remux* dengan ffmpeg bila perlu, lalu dihapus otomatis.

### Struktur Direktori

```text
ArWatcher/
├── app/                  # Halaman & route handler Next.js
│   ├── page.tsx          # Landing publik (/)
│   ├── login/            # Masuk & daftar (/login)
│   ├── dashboard/        # Dashboard pengguna (/dashboard)
│   ├── room/[code]/      # Room nonton bareng (/room/[code])
│   ├── settings/         # Pengaturan akun (/settings)
│   ├── panduan/          # Panduan pengguna (/panduan)
│   ├── privasi/          # Kebijakan privasi (/privasi)
│   ├── syarat/           # Syarat layanan (/syarat)
│   └── api/              # API: auth, rooms, media, youtube, health, dll.
├── components/
│   ├── dashboard/        # Form buat room, grid room publik, riwayat, kartu sambutan
│   ├── room/             # Player, YouTubeStage, chat, antrean, momen, tutorial
│   ├── marketing/        # Komponen landing & halaman legal
│   └── settings/         # Komponen pengaturan
├── server/               # Server Socket.io (sinkronisasi, chat, antrean)
├── lib/                  # Logika bersama: auth, media, room, tutorial, shared
├── prisma/               # Skema database, migrasi, dan seed
├── tests/                # Unit test (Vitest), integrasi, dan e2e (Playwright)
├── docs/                 # Runbook deployment (deploy-tunnel.md, dll.)
├── deploy/systemd/       # Unit systemd untuk web, tunnel, database, backup
└── scripts/              # Script bantu (database dev, backup, dll.)
```

---

## Keamanan & Privasi

1. **Sesi Cookie `httpOnly`** Sesi login disimpan dalam cookie `httpOnly` bertanda tangan (masa berlaku 7 hari), sehingga tidak dapat dibaca JavaScript di browser. Token socket berumur pendek (300 detik) diterbitkan terpisah untuk koneksi *real-time*.
2. **Google OAuth dengan State Bertanda Tangan** Alur login Google memakai parameter `state` bertanda tangan untuk mencegah pemalsuan permintaan, dan akun Google ditautkan ke akun email yang sama.
3. **Room Privat Berkode & Otorisasi Host di Server** Room privat hanya dapat dimasuki dengan kodenya. Perintah *playback*, moderasi, dan penutupan room diverifikasi di server sebagai milik host.
4. **Upload Bersifat Sementara** File upload lokal dihapus saat room ditutup, media diganti, atau setelah TTL 3 jam (penyapuan berkala tiap jam). Tidak ada file pengguna yang disimpan permanen.
5. **Batas Laju (*Rate Limit*)** Percobaan autentikasi, gabung room, upload, dan pencarian YouTube dibatasi lajunya untuk meredam penyalahgunaan.
6. **Halaman Privasi & Syarat** Kebijakan privasi dan syarat layanan tersedia publik di `/privasi` dan `/syarat`.

---

## Quick Start (Untuk Developer & Evaluator)

### Prasyarat

- **Node.js** ≥ 22 LTS
- **pnpm**
- **Docker / Podman Compose** (untuk PostgreSQL lokal), atau PostgreSQL yang sudah berjalan
- **ffmpeg / ffprobe** (untuk *remux* upload MKV/MOV)

### Menjalankan Secara Lokal

```bash
pnpm install
cp .env.example .env
pnpm dev
```

`pnpm dev` akan menjalankan PostgreSQL via Compose, menerapkan migrasi (`prisma migrate deploy`), menjalankan seed, lalu menyalakan web di http://localhost:3000 dan server Socket.io di http://localhost:3001.

Variabel lingkungan yang dipakai (lihat `.env.example` untuk keterangan lengkapnya; jangan pernah meng-commit nilai rahasia):

| Variabel | Keterangan |
| --- | --- |
| `DATABASE_URL` | Koneksi PostgreSQL |
| `SESSION_SECRET` | Rahasia penandatanganan sesi |
| `SOCKET_TOKEN_SECRET` | Rahasia token socket |
| `SOCKET_PORT` | Port server Socket.io (bawaan `3001`) |
| `NEXT_PUBLIC_SOCKET_URL` | URL socket untuk browser (kosongkan untuk *same-origin* di produksi) |
| `DEMO_VIDEO_URL` | Klip demo bawaan (`/demo/sample.mp4`) |
| `LOCAL_UPLOAD_DIR` | Folder upload sementara (kosong = `./uploads`) |
| `YOUTUBE_API_KEY` | Opsional; mengaktifkan pencarian YouTube penuh di *picker* |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Opsional; login Google |
| `GOOGLE_REDIRECT_URI` | Opsional; bawaan `<origin>/api/auth/google/callback` |
| `DEMO_ACCOUNT_PASSWORD` | Opsional; akun demo hanya di-seed bila diisi |

### Build & Menjalankan Produksi

```bash
pnpm db:deploy   # terapkan migrasi ke database produksi
pnpm db:seed     # seed (akun demo hanya bila DEMO_ACCOUNT_PASSWORD diisi)
pnpm build
pnpm start       # web + socket sekaligus
```

Periksa kesehatan layanan lewat `GET /api/health`. Panduan deployment publik (Cloudflare Tunnel, unit systemd, backup otomatis, rotasi akun demo) tersedia di [`docs/deploy-tunnel.md`](docs/deploy-tunnel.md) dan [`deploy/systemd/`](deploy/systemd/).

### Akun & Room Demo

Akun demo hanya dibuat bila `DEMO_ACCOUNT_PASSWORD` diisi di `.env`; password-nya tidak disimpan di repo. Kosongkan variabel itu pada deploy publik agar seed demo dilewati, dan rotasi password dengan mengganti nilainya lalu menjalankan ulang `pnpm db:seed`.

- **Host**: `demo@arwatcher.local`
- **Host room demo**: `room@arwatcher.local` (pemilik room `DEMK42`)
- **Guest**: `guest@arwatcher.local`
- **Kode room demo**: `DEMK42` (memakai klip lokal `/demo/sample.mp4`)

---

## Pengujian & Kerapihan Kode

```bash
pnpm typecheck   # TypeScript strict (tsc --noEmit)
pnpm lint        # ESLint
pnpm test        # Vitest — unit & integrasi (54 unit test)
pnpm build       # Build produksi Next.js
pnpm test:e2e    # Playwright end-to-end
```

Kode terstruktur per domain (`app/`, `components/room`, `components/dashboard`, `server/`, `lib/`), ditulis dengan TypeScript *strict* dan divalidasi skema (Zod) pada batas API.

---

## Atribusi

- Video demo lokal `public/demo/sample.mp4` menggunakan cuplikan pendek **Big Buck Bunny** oleh **Blender Foundation** (lisensi **CC-BY 3.0**).
- Seluruh kode ditulis mandiri. Referensi arsitektur umum sinkronisasi room dipelajari dari proyek *open-source* OpenTogetherTube dan stremio-watch-together.

---

## Pembuat

**Ibnu Hambal Al Bantani Rch** — SMK Negeri 1 Cianjur, Rekayasa Perangkat Lunak.

ArWatcher dibuat untuk **Traspac Competition**, kategori Web/Mobile Apps, tema *"Innovate to Elevate the Future with Tech"*.
