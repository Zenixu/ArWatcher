# Handoff deploy — konteks untuk Muse

Dokumen ini untuk agen yang melanjutkan pekerjaan deploy. Isinya fakta yang sudah
diverifikasi, keputusan yang sudah diambil, dan pertanyaan yang masih terbuka.
Jangan mengubah perilaku produk tanpa diminta; fokus dokumen ini adalah cara
menjalankan aplikasi di internet.

## 1. Apa yang ada sekarang

ArWatcher adalah aplikasi nonton bareng privat: Next.js 16 (App Router) + Socket.io
di proses terpisah + PostgreSQL lewat Prisma.

| Bagian | Lokasi | Port |
|---|---|---|
| Web (Next.js) | `app/`, `components/` | 3000 |
| Socket.io | `server/index.ts` | 3001 |
| PostgreSQL | Docker `arwatcher-db` saat dev | 55434 (host) |
| Upload media | disk lokal (`public/uploads` / storage adapter) | — |

Perintah penting:

```bash
pnpm dev            # db + migrate + seed + web + socket
pnpm dev:web        # Next.js saja
pnpm dev:socket     # socket saja
pnpm test           # Vitest
pnpm test:e2e       # Playwright (butuh web + socket hidup)
pnpm build          # prisma generate + next build
```

Status git saat dokumen ini dibuat: `main` bersih, semua tes hijau
(`test` 36/36, `test:e2e` 5/5, `typecheck`, `lint`, `build`).

## 2. Fakta yang membatasi pilihan hosting

1. **Socket.io butuh proses hidup terus.** Tidak bisa serverless.
2. **ffmpeg dipakai untuk remux MKV/MOV.** Butuh binary dan memori; Vercel tidak punya.
3. **Upload ditulis ke disk.** Vercel read-only, jadi upload harus pindah ke object
   storage kalau web dipisah dari mesin.
4. **State room aktif ada di memori socket server.** Kalau proses mati, peserta
   putus dan state dipulihkan dari DB (cold start), bukan dari memori.
5. **Client masih memakai `NEXT_PUBLIC_SOCKET_URL`, default `http://localhost:3001`**
   (`components/RoomClient.tsx:74`). Di produksi ini harus origin yang sama atau
   subdomain eksplisit.

Konsekuensi: **Vercel saja tidak bisa**. Vercel + socket di mesin lain bisa secara
teknis, tapi menambah satu platform, satu subdomain, CORS, dan pipeline deploy kedua.

## 3. Opsi yang sudah dievaluasi

### A. Satu VPS + Caddy (rekomendasi)
- Satu mesin menjalankan web 3000, socket 3001, Postgres, Caddy.
- Caddy menangani HTTPS dan routing:
  - `/socket.io/*` → `127.0.0.1:3001`
  - sisanya → `127.0.0.1:3000`
- Upload tetap disk lokal; backup via `pg_dump` + rsync.
- Biaya: VPS 2 GB RAM sekitar Rp70–120rb/bulan.
- Kelebihan: tidak ada perubahan arsitektur, satu domain, satu pipeline.

### B. Cloudflare Tunnel dari mesin sendiri
- Aplikasi jalan di PC (Fedora), `cloudflared` membuat koneksi keluar.
- Tidak perlu buka port rumah, aman dari CGNAT, HTTPS otomatis.
- Syarat: PC menyala selama sesi dinilai; upload rumah cukup (video tidak
  di-stream dari server).
- Nameserver domain harus dipindah ke Cloudflare (free plan, tanpa kartu).
- Ingress bisa memetakan path: `/socket.io/*` → `localhost:3001`, sisanya → 3000.

### C. Railway / Render (Docker)
- Satu service Docker menjalankan dua proses, Postgres addon, volume upload.
- Lebih mahal, tapi tanpa urus OS.

### D. Tiga akun instabox + failover otomatis
Ide yang diajukan pemilik: tiga box, satu mati pindah ke berikutnya, pemantauan
oleh agen AI. Analisis awal:

- **State harus keluar dari box dulu.** Tanpa Postgres eksternal (Neon/Supabase)
  dan object storage (R2/S3), box kedua akan tampil kosong. Ini prasyarat, bukan
  detail.
- **Cloudflare free plan tidak punya health check / multi-origin.** Load Balancer
  berbayar (~$5/bln). Alternatif gratis: Cloudflare Worker cron yang mengecek
  `/health` lalu mengubah CNAME lewat API — artinya menulis control plane sendiri.
- **Socket in-memory tidak ikut pindah.** Semua klien putus, reconnect, lalu cold
  start dari DB. Chat yang belum tersimpan dan reaksi hilang.
- **Tiga akun untuk satu aplikasi kemungkinan melanggar ToS instabox.** Perlu dicek.
- **Pemantauan oleh AI tidak disarankan untuk failover.** Health check harus
  deterministik dan cepat; script/Worker lebih tepat. AI boleh dipakai untuk
  analisis pasca-insiden, bukan pengambil keputusan realtime.

Kesimpulan sementara: failover otomatis adalah over-engineering untuk lomba.
Urutan yang disarankan: satu box stabil → cadangan manual (jalankan tunnel di box
lain, ubah CNAME) → otomatis hanya kalau masih ada waktu.

## 4. Yang perlu diteliti Muse

Jawab dengan bukti, bukan asumsi. Tandai mana yang belum terverifikasi.

1. **instabox**: apakah menerima inbound 80/443? Apakah `cloudflared` boleh jalan?
   Bagaimana perilaku idle auto-pause? Apakah disk persisten antar restart? Apa isi
   ToS soal beberapa akun untuk satu proyek?
2. **Cloudflare Tunnel**: dukung ingress per-path untuk satu hostname? Batas free
   plan? Cara memindahkan nameserver tanpa downtime?
3. **Failover gratis**: apakah Cloudflare Worker cron + API DNS cukup, dan berapa
   latensi deteksi yang realistis? Bandingkan dengan Load Balancer berbayar.
4. **Postgres eksternal**: Neon free tier vs Supabase; perilaku connection pooling
   dengan Prisma; batas koneksi saat socket server reconnect.
5. **Object storage**: R2 vs S3; cara mengganti adapter upload lokal tanpa
   mengubah route API; batas ukuran 3 GiB per file dan cleanup 3 jam.
6. **ffmpeg di mesin kecil**: kebutuhan RAM untuk remux file besar; apakah perlu
   queue job terpisah.

## 5. Pekerjaan kode yang kemungkinan dibutuhkan

Hanya kalau opsi A/B/C dipilih. Jangan kerjakan semuanya sekaligus.

1. `SOCKET_URL`: pakai `window.location.origin` di produksi, fallback ke
   `NEXT_PUBLIC_SOCKET_URL` saat dev.
2. `GET /api/health`: status web, koneksi DB, dan (opsional) socket.
3. `Dockerfile` multi-stage + `docker-compose.yml` (web, socket, postgres, caddy).
4. `Caddyfile` dengan routing `/socket.io/*`.
5. `.env.production.example` lengkap: `DATABASE_URL`, `SESSION_SECRET`,
   `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SOCKET_URL`, kredensial Google OAuth,
   konfigurasi storage.
6. Abstraksi storage upload (lokal vs S3/R2) tanpa mengubah kontrak API.
7. Migrasi DB otomatis saat start (`prisma migrate deploy`), bukan `migrate dev`.
8. Dokumentasi langkah deploy yang bisa dijalankan ulang.

## 6. Batasan kerja

- Jangan commit secret, token, atau isi `.env`.
- Jangan menghapus fitur atau mengubah copy produk tanpa persetujuan.
- Jangan mengubah skema DB yang menghapus data.
- Setelah perubahan: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`,
  `pnpm build` harus hijau.
- Perubahan server socket butuh restart proses socket, bukan hanya Next.js.
- Bahasa UI tetap Indonesia; komentar kode menjelaskan alasan, bukan narasi baris.

## 7. Definisi selesai untuk deploy

- `https://<domain>` membuka landing, login Google, dashboard, dan room.
- Dua browser berbeda bisa sinkron play/pause/seek di room yang sama.
- Upload file lokal berhasil dan bisa diputar setelah proses restart.
- HTTPS valid, tidak ada mixed content, tidak ada `localhost` di bundle produksi.
- Health check mengembalikan 200 saat web dan DB hidup.
- Tidak ada secret di repo; `.env.production.example` lengkap.
