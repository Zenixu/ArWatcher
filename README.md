# ArWatcher

Aplikasi web nonton bareng privat berbasis room dengan kontrol playback oleh host, chat real-time, reaksi emoji, dan fitur **Tandai Momen** (bookmark bertimestamp yang dapat diekspor ke Markdown/JSON sebagai catatan belajar).

## Fitur Utama

- **Autentikasi & Room Privat Berkode**: Register/login email + password atau Google (`httpOnly` cookie), kode room 6 karakter tanpa huruf ambigu (`0/O/1/I`).
- **Sinkronisasi Real-Time**: Estimasi clock offset gaya NTP (sampel RTT terkecil), heartbeat in-memory 3 detik (tanpa DB write tiap tick), serta koreksi drift adaptif (`playbackRate` / `seek`).
- **Kontrol Host & Auto-Pause**: Hanya host yang mengontrol `play`, `pause`, dan `seek`. Jika host terputus >5 detik, room dijeda otomatis untuk guest.
- **Tandai Momen & Ekspor Catatan**: Penanda bertimestamp `expectedPositionSec`, edit/hapus oleh pembuat atau host, riwayat room, mode baca-saja saat room ditutup, serta ekspor ke `.md` / `.json`.
- **Moderasi Minimal**: Host dapat mute chat, kick peserta, atau menutup room.
- **Room Privat & Publik**: Host memilih akses room saat membuatnya. Room publik tampil di dashboard semua user; room privat hanya bisa masuk dengan kode. Satu host hanya boleh punya satu room aktif, dan room tetap bisa dibuka lagi sampai 24 jam setelah kunjungan terakhir.
- **Picker Video YouTube**: cari dan pilih video lewat thumbnail tanpa menempel link. Host klik untuk langsung memutar, guest klik untuk mengirim request. Tanpa `YOUTUBE_API_KEY`, picker memakai katalog kurasi film Blender open-source.
- **Dua Tema**: gelap (default) atau terang, dipilih di Pengaturan → Tampilan. Tersimpan di preferensi akun dan localStorage; room tetap gelap agar video nyaman.
- **Terjemahan Subtitle YouTube**: pemilih bahasa subtitle di pojok video (CC off + 15 bahasa). Berlaku per pengguna, host maupun guest, dan iframe dimuat ulang di detik yang sama saat bahasa diganti.
- **Antrean Tonton & Upload Film**: Guest bisa mengirim URL, memilih dari daftar, atau upload film lokal. Host mengatur urutan lewat "Putar sekarang", "Berikutnya", atau "Tolak"; video yang diantrekan diputar otomatis saat video sebelumnya selesai. Film MKV/MOV di-remux ke MP4 tanpa transcode video. Subtitle `.srt`/`.vtt` ikut tersinkron.
- **Pengaturan**: Profil, ukuran teks/subtitle, kurangi animasi, ganti password, cabut semua sesi; host juga bisa mengatur judul room, izin request, dan masa aktif.
- **Tampilan Guest**: Volume lokal, fullscreen, dan track CC YouTube mengikuti host tanpa bisa mengubah posisi playback.

## Cara Menjalankan

Prasyarat: **Node.js ≥22 LTS**, **pnpm**, **Docker / Podman Compose**, dan **ffmpeg/ffprobe** untuk upload film lokal.

```bash
cp .env.example .env && pnpm dev
```

`LOCAL_UPLOAD_DIR` di `.env` menentukan folder upload sementara; kosongkan untuk memakai `./uploads`.
Saat dijalankan di instabox, arahkan ke path di box tersebut, misalnya `LOCAL_UPLOAD_DIR=/var/lib/arwatcher/uploads`.
File upload dihapus saat room ditutup, video/subtitle diganti, atau setelah 3 jam (sweep saat server start dan tiap jam). Data tidak disimpan permanen, jadi tidak perlu Google Drive.

Halaman awal `/` adalah landing publik. Dashboard setelah login ada di `/dashboard`; autentikasi tetap di `/login`.

Script `pnpm dev` akan menjalankan:
1. PostgreSQL via Docker/Podman Compose (`--wait` + healthcheck `pg_isready`)
2. `prisma migrate deploy`
3. `prisma db seed` (idempoten)
4. Next.js (`http://localhost:3000`) dan server Socket.io (`http://localhost:3001`)

### Akun & Room Demo Bawaan

Akun demo hanya dibuat bila `DEMO_ACCOUNT_PASSWORD` diisi di `.env` (lihat
`.env.example`); password-nya tidak disimpan di repo. Kosongkan variabel itu
di deploy publik agar seed demo dilewati. Untuk merotasi password demo, ganti
nilai `DEMO_ACCOUNT_PASSWORD` lalu jalankan `pnpm db:seed` — akun demo yang
sudah ada akan diperbarui password-nya.

- **Host**: `demo@arwatcher.local` (bebas membuat room)
- **Host room demo**: `room@arwatcher.local` (pemilik room `DEMK42`)
- **Guest**: `guest@arwatcher.local`
- **Kode Room Demo**: `DEMK42` (memakai klip lokal `/demo/sample.mp4`)

Deploy publik via Cloudflare Tunnel, systemd user service, backup otomatis,
dan rotasi akun demo: lihat `docs/deploy-tunnel.md`.

## Pengujian

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

## Atribusi & Referensi

- Video demo lokal `public/demo/sample.mp4` menggunakan cuplikan pendek **Big Buck Bunny** oleh **Blender Foundation** (lisensi **CC-BY 3.0**).
- Seluruh kode ditulis mandiri. Referensi arsitektur umum sinkronisasi room dipelajari dari proyek open-source *OpenTogetherTube* dan *stremio-watch-together*.
