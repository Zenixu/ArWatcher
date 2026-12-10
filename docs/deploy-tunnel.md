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
(`components/room/RoomClient.tsx`), tidak ada subdomain socket dan tidak ada CORS.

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

## 8. Tahan reboot: systemd user service

Unit siap pakai ada di `deploy/systemd/`: `arwatcher-web.service`
(web + socket, `Restart=always`), `arwatcher-tunnel.service`, dan
`arwatcher-backup.service` + `arwatcher-backup.timer` (backup harian).
Sesuaikan `WorkingDirectory`/`EnvironmentFile` di unit web dan backup
dengan lokasi repo di laptop. Unit web memuat `.env` dari repo, lalu
`~/.config/arwatcher/env` bila ada (berkas `KEY=VALUE`, awalan `-` membuatnya
opsional) supaya secret produksi bisa tinggal di luar repo, lalu:

```bash
mkdir -p ~/.config/systemd/user
cp deploy/systemd/arwatcher-*.service deploy/systemd/arwatcher-*.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now arwatcher-db.service arwatcher-web.service \
  arwatcher-tunnel.service arwatcher-backup.timer
loginctl enable-linger "$USER"   # service tetap jalan tanpa login GUI
```

Cek status dan log:

```bash
systemctl --user status arwatcher-web arwatcher-tunnel
journalctl --user -u arwatcher-web -f
curl -s https://app.domainmu.id/api/health
```

Database berjalan sebagai container Podman rootless, jadi unit
`arwatcher-db.service` menyalakannya saat boot (`podman start arwatcher-db`),
dan unit web menunggu `pg_isready` sampai 120 detik sebelum start. Urutannya:
`arwatcher-db` → `arwatcher-web` → `arwatcher-tunnel`. `podman-restart.service`
boleh ikut di-enable, tetapi tidak cukup: container yang pernah dihentikan manual
tidak dianggap "should-start-on-boot" oleh Podman.

Catatan: unit web menjalankan `pnpm start` (hasil `pnpm build` terakhir).
Setelah `git pull` dan perubahan `NEXT_PUBLIC_*`, build ulang dulu, baru
`systemctl --user restart arwatcher-web`. Perubahan di `server/**`
membutuhkan restart proses socket — restart unit web sudah mencakup
keduanya karena web dan socket jalan dalam satu unit.

## 9. Backup database otomatis

`scripts/backup-db.sh` menjalankan `pg_dump` di dalam container
`arwatcher-db`, menyimpan gzip bertimestamp ke `~/backups/arwatcher`
(di luar repo, izin file ketat), dan menghapus backup lebih tua dari
14 hari. Timer systemd di atas menjalankannya tiap hari 03:30
(`Persistent=true`: backup yang terlewat saat laptop mati dijalankan
saat laptop hidup lagi). Uji manual sekali:

```bash
bash scripts/backup-db.sh
ls -lh ~/backups/arwatcher
```

Restore (hati-hati, menimpa isi database):

```bash
gzip -dc ~/backups/arwatcher/arwatcher-YYYYMMDD-HHMMSS.sql.gz | \
  docker exec -i arwatcher-db psql -U arwatcher -d arwatcher
```

Alternatif tanpa systemd, contoh cron harian:

```cron
30 3 * * * /usr/bin/env bash /home/<user>/Projects/Lomba/ArWatcher/scripts/backup-db.sh >> /home/<user>/backups/arwatcher/backup.log 2>&1
```

## 10. Rotasi akun demo

Password akun demo (`demo@`, `room@`, `guest@arwatcher.local`) tidak lagi
disimpan di repo. Seed hanya membuat/merotasi akun demo bila
`DEMO_ACCOUNT_PASSWORD` diisi di `.env`:

```bash
# Di .env laptop deploy: isi password kuat yang tidak dibagikan publik.
# DEMO_ACCOUNT_PASSWORD=<password-baru>
pnpm db:seed
```

Menjalankan seed dengan nilai baru merotasi password ketiga akun demo.
Untuk menonaktifkan akun demo di deploy publik, kosongkan
`DEMO_ACCOUNT_PASSWORD` (seed berikutnya dilewati) — tetapi akun yang
sudah terlanjur ada di database tetap harus dirotasi sekali dengan
password acak yang tidak dipakai siapa pun, atau dihapus dari database,
sebelum URL dibagikan ke juri.

## 11. Publish aplikasi Google OAuth

Google Cloud Console menolak "Publish app" sebelum URL kebijakan privasi
dan syarat layanan hidup. Keduanya sudah tersedia di aplikasi:

- `https://app.domainmu.id/privasi`
- `https://app.domainmu.id/syarat`

Isi kedua URL itu di OAuth consent screen, daftarkan origin dan redirect
URI `https://app.domainmu.id/api/auth/google/callback`, lalu publish.
Tanpa publish, hanya test user yang terdaftar yang bisa login Google.
