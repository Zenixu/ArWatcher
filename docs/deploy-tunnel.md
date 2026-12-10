# Deploy gratis via Cloudflare Tunnel (dari laptop sendiri)

Jalur deploy publik ArWatcher tanpa VPS dan tanpa kartu: aplikasi jalan di
laptop, `cloudflared` membuat koneksi keluar ke Cloudflare, domain publik
meneruskan trafik ke laptop. HTTPS otomatis, tidak perlu membuka port rumah,
aman dari CGNAT.

Konsekuensi yang harus diterima sejak awal:

- **Laptop harus menyala dan terhubung internet** selama sesi dinilai.
  Matikan sleep otomatis sebelum demo.
- **Bandwidth upload rumah ikut menentukan.** Room YouTube tidak men-stream
  dari server, tetapi video upload lokal diputar dari disk laptop lewat tunnel.
- Ini jalur demo terjadwal (semifinal/final lomba), bukan hosting 24/7.
  Untuk online terus-menerus, lihat opsi VPS di `docs/deploy-handoff.md`.

## 1. Siapkan domain di Cloudflare (jauh-jauh hari)

1. Buat akun Cloudflare (free plan, tanpa kartu), tambahkan domain.
2. Pindahkan nameserver domain ke Cloudflare di registrar. Propagasi bisa
   berjam-jam; lakukan **beberapa hari sebelum penilaian**, bukan hari-H.
3. Pastikan record lama yang masih dipakai (mis. email) ikut tersalin.

## 2. Install cloudflared dan buat tunnel

Di Fedora:

```bash
sudo dnf install cloudflared   # atau unduh binary resmi Cloudflare
cloudflared tunnel login
cloudflared tunnel create arwatcher
cloudflared tunnel route dns arwatcher app.domainmu.id
```

File kredensial tunnel tersimpan di `~/.cloudflared/` — itu secret, jangan
di-commit.

## 3. Konfigurasi ingress (satu hostname, dua proses)

Buat `~/.cloudflared/config.yml`:

```yaml
tunnel: arwatcher
credentials-file: /home/<user>/.cloudflared/<tunnel-id>.json

ingress:
  # Socket.io dilayani origin yang sama: path ini ke proses socket.
  - hostname: app.domainmu.id
    path: ^/socket\.io/.*
    service: http://localhost:3001
  # Sisanya ke Next.js.
  - hostname: app.domainmu.id
    service: http://localhost:3000
  - service: http_status:404
```

Karena client memakai origin halaman secara default
(`components/RoomClient.tsx`), tidak ada subdomain socket dan tidak ada CORS.

## 4. Environment produksi

```bash
cp .env.production.example .env
# Isi DATABASE_URL, SESSION_SECRET, SOCKET_TOKEN_SECRET (openssl rand -hex 32).
# NEXT_PUBLIC_SOCKET_URL biarkan kosong (same-origin).
# LOCAL_UPLOAD_DIR arahkan ke disk lega / drive eksternal.
```

Catatan: variabel `NEXT_PUBLIC_*` dibakar saat build. Mengubahnya berarti
`pnpm build` ulang.

Kalau login Google dipakai, daftarkan dulu di Google Cloud Console:
origin `https://app.domainmu.id` dan redirect URI
`https://app.domainmu.id/api/auth/google/callback`.

## 5. Build dan jalankan

```bash
pnpm install
pnpm db:deploy     # prisma migrate deploy (bukan migrate dev)
pnpm build
pnpm start         # web 3000 + socket 3001
```

Di terminal lain:

```bash
cloudflared tunnel run arwatcher
```

## 6. Verifikasi sebelum hari-H

- [ ] `https://app.domainmu.id` membuka landing dengan HTTPS valid.
- [ ] `https://app.domainmu.id/api/health` mengembalikan 200
      (`{"ok":true,"web":true,"db":true,"socket":true}`).
- [ ] Login (termasuk Google bila dipakai) sampai dashboard.
- [ ] Dua browser berbeda masuk room yang sama, play/pause/seek sinkron.
- [ ] Upload file lokal berhasil diputar, dan tetap bisa setelah proses
      web+socket direstart (file di disk, bukan memori).
- [ ] Tidak ada `localhost` di bundle produksi: buka room dari HP jaringan
      seluler (bukan WiFi rumah) dan pastikan socket tersambung.
- [ ] Akun demo bawaan sudah dirotasi/dinonaktifkan sebelum URL dibagikan.

## 7. Checklist hari demo

- Laptop colok charger, sleep otomatis mati, notifikasi dibisukan.
- `pnpm start` dan `cloudflared tunnel run arwatcher` berjalan; cek
  `/api/health` sekali lagi dari HP.
- Siapkan rencana cadangan: room demo `DEMK42` dan video presentasi lokal
  kalau internet rumah bermasalah.

## Rollback

Hentikan `cloudflared` untuk memutus akses publik seketika. Mengembalikan
nameserver ke registrar lama mengembalikan DNS seperti semula; tidak ada data
yang tinggal di Cloudflare selain konfigurasi DNS/tunnel.
