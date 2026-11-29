# PRD — ArWatcher

| Field | Nilai |
|---|---|
| Nama produk | ArWatcher |
| Versi dokumen | 0.5 — Revisi antrean tonton, pengaturan akun & room |
| Tanggal | 2026-11-29 |
| Kategori lomba | Web/Mobile Apps |
| Tema karya | Sosial / Kehidupan Sehari-hari |
| Tema lomba | "Innovate to Elevate the Future with Tech" |
| Status | Implementasi MVP selesai, unggah film & subtitle aktif |

---

## 1. Ringkasan

ArWatcher adalah aplikasi web nonton bareng berbasis room privat berkode. Satu user menjadi host dan mengontrol playback. User lain bergabung lewat kode room 6 karakter, lalu posisi video mereka mengikuti host secara real-time. Aplikasi menyediakan chat teks, daftar peserta, reaksi emoji, penanda momen bertimestamp, serta riwayat & ekspor catatan sesi.

Nilai utama: menghilangkan jarak saat menonton bersama. Digunakan untuk teman, keluarga, dan kelompok belajar.

Pembeda dibanding produk sejenis: **Tandai Momen** yang terintegrasi dengan **riwayat room dan ekspor catatan**. Peserta dapat menandai detik tertentu pada video disertai catatan singkat, melompat ke momen diskusi (untuk host), lalu membuka kembali room dan mengekspor seluruh penanda momen sebagai catatan belajar (Markdown/JSON) setelah sesi berakhir.

 Sumber video untuk sekarang dari YouTube, MP4 lokal demo (`/demo/*`), dan MP4/HLS (`m3u8`) eksternal HTTPS yang dinyatakan legal oleh pembuat room.

---

## 2. Konteks dan masalah

Skenario yang ingin diselesaikan (asumsi kebutuhan pengguna, belum diukur melalui survei formal):

- Video diputar masing-masing, lalu video call terpisah.
- Posisi video tidak sinkron; ada yang tertinggal atau mendahului.
- Host harus bilang manual "pause sebentar" lewat chat.
- Momen penting sulit ditandai, dibahas ulang, dan dirangkum setelah sesi belajar selesai.

Solusinya: satu room privat, satu sumber video, satu host, penanda momen bersama, dan catatan sesi yang dapat diekspor.

---

## 3. Analisis kompetitor

Perbandingan posisi produk terhadap aplikasi nonton bareng sejenis (berdasarkan fitur publik masing-masing produk):

| Aspek | Watch2Gether | Teleparty | Hyperbeam | ArWatcher |
|---|---|---|---|---|
| Butuh ekstensi browser | Tidak | Ya (ekstensi Chrome/Edge) | Tidak | Tidak |
| Kontrol playback terpusat | Bebas/opsional | Bebas/opsional | Virtual browser bersama | **Host-only strict** + auto-pause saat host putus |
| Penanda momen bertimestamp | Tidak ada | Tidak ada | Tidak ada | **Ada (Tandai Momen)** tersinkron dengan `expectedPositionSec` |
| Arsip & ekspor catatan belajar | Tidak ada | Tidak ada | Tidak ada | **Ada** (riwayat room + ekspor Markdown/JSON) |
| Fokus penggunaan | Nonton santai | Streaming OTT berbayar | Browsing bersama | **Nonton bareng & belajar diskursif** |
| Demo lokal tanpa internet | Tidak | Tidak | Tidak | **Ya** (klip MP4 lokal + Postgres Docker) |

Keunggulan utama ArWatcher untuk skenario edukasi dan diskusi adalah kombinasi kontrol host yang ketat (mencegah peserta saling menggeser timeline), penanda momen bertimestamp, dan persistensi catatan pasca-sesi.

---

## 4. Tujuan produk

| Tujuan | Ukuran keberhasilan |
|---|---|
| Sinkronisasi playback | Drift kembali <0,3 detik dalam 3 detik setelah event host (diukur dengan Playwright + CDP network throttling). |
| Kemudahan masuk room | User login sekali, lalu gabung dengan kode 6 karakter. |
| Keterlibatan & nilai belajar | Tiap room punya chat, daftar peserta, reaksi, Tandai Momen, serta riwayat + ekspor catatan. |
| Demonstrasi lomba | `pnpm dev` menyalakan DB (dengan healthcheck), migrasi, seed idempoten, Next.js, dan socket server. |

Trade-off yang disadari: user wajib register/login di P0. Persona tidak menjanjikan "tanpa daftar". Guest join tanpa akun masuk P1.

---

## 5. Keselarasan lomba

Ketentuan guidebook: peserta individu, satu bidang lomba, karya orisinal belum pernah ikut lomba lain, tidak ada unsur SARA/pornografi/kekerasan/pelanggaran hukum, source code dilampirkan, upload ke GitHub, dan submission berisi video + pitch deck + software system. Deadline 30 Desember 2026.

| Aspek | Bobot | Respons ArWatcher |
|---|---:|---|
| Performa Sistem | 10 | Payload kecil, broadcast per room, heartbeat in-memory tanpa DB write tiap 3 detik. |
| Pengetahuan Dasar Code | 10 | TypeScript strict dari UI sampai server; alur auth, clock sync, dan drift terstruktur. |
| Penggunaan Database | 10 | PostgreSQL + Prisma 7 (`@prisma/adapter-pg`); query user, room, member, chat, bookmark. |
| Kerapihan Code | 10 | ESLint, Prettier, komentar kontrak fungsi, tanpa duplikasi/kode mati. |
| Logika Code | 15 | Estimasi clock offset gaya NTP (RTT terendah) + koreksi drift adaptif. |
| User Interface | 15 | Player, peserta, chat, penanda momen, reaksi, moderasi, riwayat & mode baca-saja. |
| Keamanan Aplikasi | 10 | bcrypt/argon2, cookie httpOnly, refresh token socket 300s, proteksi SSRF & keanggotaan room. |
| Easy Development | 10 | `pnpm dev` satu perintah, `.env.example`, seed idempoten (host + guest). |
| Kreativitas Ide | 10 | Sosial + Pendidikan lewat Tandai Momen dan ekspor catatan diskusi di P0. |
| **Total** | **100** | |

---

## 6. Persona

### Rani — siswa kelas 12

Belajar bareng lewat video edukasi YouTube. Punya laptop dan koneksi rumahan yang kadang lambat. Setelah login, ia masuk room dengan kode 6 karakter dari teman, menandai bagian yang membingungkan, dan mengekspor catatan setelah belajar.

### Dimas — host room

Mengontrol video, pause untuk diskusi, memoderasi room jika perlu, dan melompat ke detik penanda momen saat ada pertanyaan peserta.

---

## 7. Ruang lingkup

### P0 — Wajib di MVP

1. Register dan login email + password.
2. Buat room privat berbasis kode dengan URL video legal + konfirmasi pernyataan legalitas.
3. Gabung room lewat kode 6 karakter (idempoten; host tetap host).
4. Daftar peserta dan status presence real-time.
5. Sinkronisasi `play`, `pause`, `seek` dari host + auto-pause & banner saat host terputus.
6. Sinkronisasi heartbeat host in-memory (persist ke DB di-debounce 10 detik).
7. Chat teks tersimpan di database dengan paginasi cursor.
8. Reaksi emoji dari whitelist.
9. **Tandai Momen**: tambah, edit/hapus (pembuat atau host), dan ekspor catatan sesi (Markdown/JSON).
10. **Riwayat room milik user**: melihat daftar room yang pernah diikuti dan membuka room tertutup dalam mode baca-saja.
11. Moderasi minimal oleh host: kick peserta, mute chat peserta, dan tutup room (`room:close`).
12. Indikator koneksi, clock sync, dan status "Mengikuti host" untuk guest.
13. **Antrean Tonton**: guest mengirim URL/memilih dari daftar/upload film; host memilih "Putar sekarang", "Berikutnya", atau "Tolak". Status antrean (`pending`/`accepted`/`rejected`) terlihat semua peserta, dan video `accepted` diputar otomatis saat video host selesai.
14. **Upload lokal**: film MP4/MOV/MKV/WebM (MKV di-remux ke MP4 tanpa transcode video) dan subtitle VTT/SRT; diputar tanpa keluar room.
15. Fullscreen guest, volume lokal guest, dan sinkronisasi track CC YouTube dari host ke guest.
16. **Pengaturan akun**: profil, ukuran teks/subtitle, kurangi animasi, ganti password, dan cabut semua sesi.
17. **Pengaturan room**: host mengubah judul, mengizinkan/menolak request guest, dan memperpanjang masa aktif room.

### P1

1. Guest join tanpa akun.
2. Mode diskusi: pause otomatis tiap interval.
3. Transfer host otomatis/manual saat host putus.
4. Vote antrean dan hapus akun.

### P2

1. Voice chat WebRTC.
2. Subtitle multi-bahasa dengan pemilih track.
3. Aplikasi Android/iOS native.
4. Transcode video untuk codec yang tidak didukung browser.

File upload bersifat **sementara per sesi**: disimpan di folder lokal server (`LOCAL_UPLOAD_DIR`), dihapus saat room ditutup/video diganti/subtitle diganti, dan dihapus otomatis setelah 24 jam untuk file sisa room yang crash.

---

## 8. Arsitektur

```text
Browser (Next.js, port 3000)
   |
   |-- HTTP ----> /api/auth, /api/rooms ----> PostgreSQL (Prisma 7 + pg adapter)
   |
   `-- WS ------> Socket.io (port 3001) ----> PostgreSQL (Prisma 7 + pg adapter)
```

Keputusan:

- Socket.io berjalan sebagai proses Node terpisah (`server/index.ts`), bukan di Route Handler Next.js.
- REST session memakai cookie `httpOnly`. Socket memakai token berumur 300 detik dari `POST /api/socket-token` yang diambil ulang otomatis via callback `auth` setiap connect/reconnect.
- `room:join` hanya membawa `code`; identitas user diambil dari token handshake.
- PostgreSQL lokal via Docker dengan healthcheck. Tidak bergantung cloud saat demo.
- `prisma.config.ts` mengatur konfigurasi CLI Prisma 7; `lib/db.ts` memuat `dotenv/config` dan menginisialisasi `PrismaClient` dengan `@prisma/adapter-pg` untuk dipakai bersama oleh Next.js API routes dan socket server.
- Aksi real-time di dalam room aktif (sync, chat, reaksi, CRUD bookmark, moderasi, tutup room) lewat Socket.io agar broadcast langsung terjadi tanpa perlu IPC/Redis antar proses. REST dipakai untuk auth, manajemen room/join, riwayat, paginasi chat lama, dan ekspor catatan.

Struktur folder:

```text
prisma.config.ts
compose.yaml
app/
  api/auth/register/route.ts
  api/auth/login/route.ts
  api/auth/logout/route.ts
  api/socket-token/route.ts
  api/rooms/route.ts
  api/rooms/[code]/route.ts
  api/rooms/[code]/join/route.ts
  api/rooms/[code]/messages/route.ts
  api/rooms/[code]/bookmarks/route.ts
  api/rooms/[code]/export/route.ts
  login/page.tsx
  room/[code]/page.tsx
  page.tsx
components/
  RoomClient.tsx
  VideoPlayer.tsx
  ChatPanel.tsx
  ParticipantList.tsx
  ReactionOverlay.tsx
  MomentMarker.tsx
lib/
  db.ts
  session.ts
  socket-token.ts
  sync.ts
  validation.ts
server/
  index.ts
prisma/
  schema.prisma
  seed.ts
public/demo/sample.mp4
```

---

## 9. Model data

| Model | Field penting | Constraint & Catatan |
|---|---|---|
| `User` | `id`, `email` unique, `passwordHash`, `displayName`, `createdAt`, `updatedAt` | email lowercase |
| `Room` | `id`, `code` unique, `hostId`, `mediaUrl`, `mediaType`, `isPlaying`, `positionSec`, `positionUpdatedAt`, `status`, `expiresAt`, `createdAt`, `updatedAt` | `status = active\|closed`; default `expiresAt = createdAt + 24 jam` |
| `RoomMember` | `roomId`, `userId`, `role`, `isMuted`, `kickedAt`, `joinedAt` | `@@unique([roomId, userId])`, index `roomId`, index `userId`; `role = host\|guest` |
| `Message` | `id`, `roomId`, `userId`, `body`, `createdAt` | index `[roomId, createdAt]` |
| `Bookmark` | `id`, `roomId`, `userId`, `positionSec`, `note`, `createdAt`, `updatedAt` | index `[roomId, positionSec]` |

Alfabet kode room: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. Tanpa `0`, `O`, `1`, `I`.

Contoh query pesan terbaru (membalik urutan agar tampil kronologis di UI):

```ts
const rows = await prisma.message.findMany({
  where: { roomId },
  orderBy: { createdAt: 'desc' },
  take: 50,
});
const messages = rows.reverse();
```

---

## 10. REST API

Format error: `{ "error": { "code": "ROOM_NOT_FOUND", "message": "Room tidak ditemukan" } }`.

| Method | Path | Request | Sukses | Error |
|---|---|---|---|---|
| POST | `/api/auth/register` | `{ email, password, displayName }` | 201 `{ userId }` | 409 `EMAIL_USED`, 422 `INVALID_INPUT` |
| POST | `/api/auth/login` | `{ email, password }` | 200 Set-Cookie session | 401 `INVALID_CREDENTIALS` |
| POST | `/api/auth/logout` | – | 204 | – |
| POST | `/api/socket-token` | – | 200 `{ token, expiresIn: 300 }` | 401 `UNAUTHENTICATED` |
| GET | `/api/rooms` | – | 200 `{ rooms }` (riwayat room milik user: role, status, jumlah bookmark) | 401 `UNAUTHENTICATED` |
| POST | `/api/rooms` | `{ mediaUrl, legalConfirmed }` | 201 `{ code, mediaType, expiresAt }` (`mediaType` diturunkan server) | 422 `INVALID_MEDIA_URL`, `LEGAL_CONFIRM_REQUIRED` |
| GET | `/api/rooms/[code]` | – | 200 info minimal; jika non-member: `{ code, status, mediaType, isMember: false }`; jika member: `+ { mediaUrl, hostId, role, isMuted, expiresAt, isMember: true }` | 404 `ROOM_NOT_FOUND`, 403 `ROOM_KICKED` |
| POST | `/api/rooms/[code]/join` | – | 200 `{ role }` (idempoten; host tetap `"host"`, non-member dibuat `"guest"`) | 404 `ROOM_NOT_FOUND`, 403 `ROOM_KICKED`, 409 `ROOM_CLOSED` |
| GET | `/api/rooms/[code]/messages?cursor=` | – | 200 `{ messages, nextCursor }` (wajib member) | 403 `FORBIDDEN`, 404 |
| GET | `/api/rooms/[code]/bookmarks` | – | 200 `{ bookmarks }` (wajib member; dipakai mode baca-saja room tertutup) | 403 `FORBIDDEN`, 404 |
| GET | `/api/rooms/[code]/export?format=md\|json` | – | 200 file/payload catatan room & bookmark (wajib member) | 403 `FORBIDDEN`, 404 |

Aturan tambahan REST:

- Semua endpoint selain register/login butuh session cookie.
- **Tidak ada duplikasi data awal**: saat room `active`, pesan awal (50 terbaru) dan bookmark dikirim sekali lewat event socket `room:state`. `GET /api/rooms/[code]` tidak mengembalikan pesan atau bookmark, dan tidak membocorkan informasi room privat ke non-member.
- Kedaluwarsa room dicek secara lazy pada `GET /api/rooms/[code]`, `POST /api/rooms/[code]/join`, dan `room:join`: jika `now > expiresAt` dan `status === "active"`, server memperbarui `status = "closed"` di DB.
- Rate limit login/register: 10 request per menit per IP. Brute force kode room: 20 percobaan join per menit per IP.

---

## 11. Kontrak Socket.io

Konfigurasi client memakai refresh token otomatis saat connect dan reconnect:

```ts
const socket = io(SOCKET_URL, {
  auth: async (cb) => {
    const token = await fetchFreshSocketToken(); // POST /api/socket-token
    cb({ token });
  },
});
```

Client → server:

| Event | Payload | Aturan |
|---|---|---|
| `clock:ping` | `{ t0 }` | Sampel estimasi clock offset (5× saat connect, ulangi tiap 30 detik) |
| `room:join` | `{ code }` | Token di `auth`; wajib member, `kickedAt == null`, `status === "active"` |
| `sync:action` | `{ action: "play"\|"pause"\|"seek", positionSec, clientTimeMs }` | Hanya host |
| `sync:heartbeat` | `{ positionSec, clientTimeMs }` | Hanya host, tiap 3 detik saat `isPlaying` |
| `chat:send` | `{ body }` | Member tidak di-mute; maks 500 karakter, 1 event/detik |
| `reaction:send` | `{ emoji }` | Member tidak di-mute; whitelist 6 emoji, 5 event/detik |
| `mark:add` | `{ positionSec, note }` | Member tidak di-mute; `positionSec` = `expectedPositionSec`; maks 120 karakter, 1 event/3 detik |
| `mark:update` | `{ bookmarkId, note }` | Hanya pembuat bookmark (`bookmark.userId`) atau `host`; maks 120 karakter |
| `mark:delete` | `{ bookmarkId }` | Hanya pembuat bookmark (`bookmark.userId`) atau `host` |
| `member:kick` | `{ targetUserId }` | Hanya host; target bukan host; set `kickedAt`, putus socket target |
| `member:mute` | `{ targetUserId, muted }` | Hanya host; target bukan host; toggle `isMuted` |
| `room:close` | – | Hanya host; set `status = "closed"`, pause playback, broadcast `room:closed` |
| `room:leave` | – | Keluar socket room |

Server → client:

| Event | Payload |
|---|---|
| `clock:pong` | `{ t0, serverTime }` |
| `room:state` | `{ room, members, messages, bookmarks, hostOnline, serverTime }` |
| `sync:state` | `{ action: "play"\|"pause"\|"seek"\|"heartbeat", isPlaying, positionSec, serverTime, hostId }` |
| `sync:ack` | `{ action, serverTime }` |
| `chat:new` | `{ message }` |
| `reaction:new` | `{ emoji, userId }` |
| `mark:new` | `{ bookmark }` |
| `mark:updated` | `{ bookmark }` |
| `mark:deleted` | `{ bookmarkId }` |
| `presence:update` | `{ members }` |
| `room:host_status` | `{ online, autoPaused }` |
| `room:kicked` | `{ reason }` |
| `room:muted` | `{ muted }` |
| `room:closed` | `{ closedAt }` |
| `room:error` | `{ code, message }` |

`presence:update` berisi user yang sedang terhubung via socket. Ini berbeda dengan `RoomMember` di database, yang permanen untuk riwayat room (kecuali ditandai `kickedAt`).

---

## 12. Algoritma sinkronisasi

### Estimasi clock offset (NTP sederhana)

Client mengirim `clock:ping` dengan `t0 = Date.now()`, server segera membalas `clock:pong` berisi `{ t0, serverTime }`. Saat diterima pada `t1 = Date.now()`:

```text
rtt = t1 - t0
offsetSample = serverTime - (t0 + rtt / 2)
```

Client mengambil 5 sampel saat mulai terhubung (dan mengulanginya berkala tiap 30 detik), lalu memilih `clockOffsetMs` dari sampel dengan **RTT terkecil** untuk meminimalkan bias asimetri jaringan.

### Ekstrapolasi posisi dan koreksi drift

Saat menerima `sync:state`:

```text
serverNow = clientNow + clockOffsetMs
elapsed = isPlaying ? max(0, (serverNow - serverTime) / 1000) : 0
expectedPositionSec = positionSec + elapsed
driftSec = currentTime - expectedPositionSec
```

| Drift | Tindakan |
|---|---|
| < 0,3 detik | Abaikan |
| 0,3–2 detik | `playbackRate` untuk MP4/HLS. YouTube memakai langkah 0,25; kalau koreksi tidak presisi, tunggu atau klik Resync. |
| > 2 detik | Paksa `seekTo(expectedPositionSec)` |

### Aturan sumber kebenaran dan edge cases

- **Sumber kebenaran state**: state **in-memory** di socket server adalah satu-satunya sumber kebenaran selama room aktif (termasuk untuk late joiner yang langsung menerima posisi ekstrapolasi terkini di `room:state`). PostgreSQL (`positionSec`, `positionUpdatedAt`, `isPlaying`) hanya dipakai sebagai **fallback cold-start** apabila socket server restart.
- Heartbeat 3 detik memperbarui state in-memory di socket server dan mem-broadcast `sync:state` dengan `action: "heartbeat"` dan `isPlaying` aktual.
- Persist ke DB dilakukan debounced tiap 10 detik dan segera saat `pause`, `seek`, `room:close`, atau host disconnect.
- **Perilaku saat host putus di P0**: jika socket host terputus dan tidak kembali dalam masa tenggang 5 detik (untuk toleransi refresh singkat), server menjeda room otomatis (`isPlaying = false`), mem-persist ke DB, lalu mengirim `sync:state` (`action: "pause"`) dan `room:host_status` (`{ online: false, autoPaused: true }`). Guest melihat banner *"Host terputus — playback dijeda sementara menunggu host kembali"*. Saat `hostId` kembali `room:join`, kontrol host aktif kembali.
- **Deteksi seek di YouTube**: IFrame API tidak memiliki event `seek` khusus. Host wrapper di `VideoPlayer.tsx` melakukan polling `getCurrentTime()` tiap 500 ms dan memicu `sync:action` (`seek`) jika selisih waktu aktual terhadap progresi yang diharapkan melebihi `1,5 detik`. Perilaku ini wajib diverifikasi pada spike 29 Nov–1 Des.
- Kontrol guest dinonaktifkan. Ada tombol **Resync** untuk menyelaraskan ulang ke `expectedPositionSec`.
- Autoplay guest bisa diblokir browser: tampilkan tombol "Mulai ikut nonton" sekali; setelah itu sync berjalan.
- Guest buffering: jeda koreksi sampai event `playing`, lalu hitung ulang drift.
- Tab ganda satu user: socket terakhir yang menang; socket lama dikeluarkan dari room.

---

## 13. UI/UX

Layar: landing + riwayat room (`/`), login/register (`/login`), buat room, gabung room, dan ruang nonton (`/room/[code]`).

Ruang nonton (`/room/[code]`) memiliki dua mode:
- **Mode aktif (`status = active`)**: player sinkron, kontrol host-only, kode room + tombol salin link, banner status host/koneksi, daftar peserta (dengan aksi kick/mute khusus host), chat real-time + load pesan lama, panel Tandai Momen, area reaksi melayang, dan tombol tutup room (host).
- **Mode baca-saja (`status = closed`)**: diakses dari riwayat room untuk membaca arsip chat, meninjau penanda momen, dan mengunduh ekspor catatan (Markdown/JSON) tanpa koneksi sync aktif.

Aturan interaksi Tandai Momen:
- Penanda dibuat menggunakan `expectedPositionSec` agar posisi tidak bergeser oleh drift lokal masing-masing peserta.
- Klik penanda oleh **host** mengirim `sync:action` (`seek`) untuk membawa seluruh room ke detik penanda tersebut.
- Klik penanda oleh **guest** hanya menyorot/membaca catatan di panel tanpa menggeser playback room (menjaga aturan kontrol host-only).
- Pembuat penanda atau host dapat mengubah catatan atau menghapus penanda saat room aktif.

Aturan visual & aksesibilitas:
- Responsif mulai 360 px.
- Kontras minimal AA.
- Tiap layar punya state loading, empty, error, sukses.
- Animasi 150–300 ms, hormati `prefers-reduced-motion`.
- Pakai `motion`. Tidak pakai emoji sebagai ikon UI; emoji hanya reaksi.
- Cantumkan atribusi **Big Buck Bunny — Blender Foundation (CC-BY 3.0)** pada footer/panel kredit room demo dan `README.md`.
- Browser utama: Chrome/Edge desktop. Safari iOS masuk P2 karena aturan autoplay/fullscreen sendiri.
- Wireframe disediakan sebagai Figma atau sketsa sederhana di `docs/wireframe.png` sebelum implementasi UI.

---

## 14. Standar kode

- TypeScript strict.
- Satu fungsi satu tanggung jawab. Fungsi >40 baris atau >3 level nesting dipecah.
- Nama verb-noun: `validateRoomCode`, `broadcastSyncState`.
- Tanpa magic number/string; simpan sebagai konstanta bernama.
- Tiap fungsi publik dan non-trivial punya komentar berisi tujuan, parameter, return, dan error yang dilempar.
- Komentar menjelaskan mengapa, bukan menarasikan kode.
- Dilarang `catch {}` kosong, `console.log` debug, import tak terpakai, duplikasi blok dua kali atau lebih.
- ESLint + Prettier dijalankan pada file yang disentuh.

---

## 15. Keamanan

- Password di-hash bcrypt atau argon2.
- Session REST di cookie `httpOnly`, `sameSite: "lax"`, `secure` di production.
- Socket token berumur 300 detik dari `POST /api/socket-token` dan di-refresh otomatis tiap reconnect; tidak membaca cookie httpOnly dari JavaScript.
- Tidak memakai Keycloak di MVP. Keycloak memberi OIDC/MFA, tapi menambah server Java, DB sendiri, dan konfigurasi realm sehingga biaya operasionalnya lebih besar daripada manfaatnya untuk skala lomba.
- Semua endpoint room & socket memverifikasi `RoomMember` dan `kickedAt == null` agar user luar yang menebak kode tidak dapat membaca chat, bookmark, atau ekspor catatan.
- Hanya host yang boleh `sync:action`, `sync:heartbeat`, `member:kick`, `member:mute`, dan `room:close`.
- Validasi URL & mitigasi SSRF:
  - URL eksternal wajib `https://`; tolak `javascript:`, `data:`, `http://`, IP privat/loopback, dan userinfo (`user:pass@`).
  - Pengecualian eksplisit untuk demo lokal: path internal `/demo/[a-zA-Z0-9_-]+\.mp4` (misalnya `/demo/sample.mp4`), ditolak jika mengandung `..`.
  - Host YouTube diizinkan hanya `youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtu.be`.
  - `mediaType` (`youtube | mp4 | hls`) diturunkan **sepenuhnya oleh server** dari host YouTube, path `/demo/*.mp4`, atau ekstensi pathname `.mp4` / `.m3u8` — **tanpa outbound HTTP fetch/HEAD** dari server ke URL input user (mencegah SSRF).
  - Opsional env `ALLOWED_MEDIA_HOSTS` dapat diaktifkan untuk membatasi domain eksternal saat mode demo terkunci.
  - Pembuat room wajib mencentang pernyataan legalitas konten (`legalConfirmed: true`).
  - Embed YouTube yang dimatikan pemiliknya ditolak lewat pesan error yang jelas di UI.
- Chat dan catatan bookmark dirender sebagai teks, bukan HTML.
- Emoji dibatasi whitelist.
- Rate limit REST (login/register 10/menit/IP; join 20/menit/IP) dan rate limit socket sesuai tabel §11.
- CORS socket hanya origin aplikasi sendiri.
- Error tidak membocorkan query atau detail internal.

---

## 16. Stack dan versi

Target dependensi awal (diverifikasi ulang terhadap registry saat `pnpm install` pada inisialisasi proyek):

| Lapisan | Pilihan | Target Versi | Catatan |
|---|---|---|---|
| Runtime | Node.js | ≥22 LTS (target 22 / 24 LTS) | Node 20 EOL April 2026 |
| Bahasa | TypeScript | strict, ^5 | |
| Frontend | Next.js | ^16.4 | |
| Styling | Tailwind CSS | ^4 (pin versi minor saat `create-next-app`) | Menjaga konsistensi setup CSS/PostCSS v4 tanpa breaking change tak terduga |
| ORM & Driver | Prisma + `@prisma/client` + `@prisma/adapter-pg` + `pg` + `dotenv` | ^7.10 (hindari tag RC 8.x) | Prisma 7 memakai `prisma.config.ts`, adapter driver PG, dan load `.env` eksplisit |
| Database | PostgreSQL | 16/17 via Docker | Healthcheck `pg_isready` |
| Real-time | `socket.io` + `socket.io-client` | ^4.8 | |
| Player | `react-player` + `hls.js` | `^3.4` + `hls.js` lokal | `hls.js` di-bundle lokal agar pemutaran HLS tidak bergantung CDN eksternal |
| Validasi | `zod` | ^4 | |
| Animasi | `motion` | ^14 | |
| Unit test | `vitest` | ^5 | |
| E2E | `@playwright/test` | ^1.65 | |
| Proses dev | `concurrently` | ^10 | |

Strategi pengujian:

- Unit: Vitest untuk `lib/sync.ts` (NTP offset + drift) dan `lib/validation.ts`.
- Integrasi socket: `socket.io-client` terhadap socket server lokal (auth refresh, idempotensi join, moderasi, auto-pause host putus).
- E2E: Playwright memakai **MP4 lokal** (`/demo/sample.mp4`) agar deterministik tanpa internet, plus **CDP network throttling** untuk menguji skenario koneksi lambat pada alur register → buat room → join → sync → chat → bookmark → ekspor.
- Tidak memakai supertest untuk Route Handler Next.js.

---

## 17. Cara menjalankan

Satu perintah:

```bash
cp .env.example .env && pnpm dev
```

Urutan script `pnpm dev`:

1. `docker compose up -d --wait db` (menunggu healthcheck `pg_isready` PostgreSQL siap)
2. `prisma migrate deploy`
3. `prisma db seed` (idempoten memakai `upsert` agar aman dijalankan berulang di setiap `pnpm dev`)
4. `concurrently "next dev" "tsx watch server/index.ts"`

Isi `.env.example`:

```text
DATABASE_URL=postgresql://arwatcher:arwatcher@localhost:5432/arwatcher
SESSION_SECRET=replace_with_random_32_bytes
SOCKET_TOKEN_SECRET=replace_with_random_32_bytes
SOCKET_PORT=3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
DEMO_VIDEO_URL=/demo/sample.mp4
```

Seed demo (idempoten):
- User host: `demo@arwatcher.local`
- User guest: `guest@arwatcher.local` (sudah terdaftar sebagai `guest` di room demo agar juri/penguji bisa langsung menguji dua browser tanpa register manual)
- Room demo: kode `DEMK42` (sesuai alfabet kode room tanpa huruf `O`), `mediaUrl = /demo/sample.mp4`, berisi contoh 2 pesan chat dan 2 bookmark Tandai Momen.
- File `public/demo/sample.mp4` memakai klip pendek (≤15 MB, 30–60 detik) dari Blender Foundation Big Buck Bunny (CC-BY 3.0) agar repo tetap ringan dan demo berjalan penuh tanpa internet.

---

## 18. Milestone

| Tanggal | Target |
|---|---|
| 2026-11-29 s.d. 12-01 | Spike sinkronisasi: socket + clock NTP + drift + YouTube seek polling + bundle lokal `hls.js` di 2 browser. |
| 2026-12-02 s.d. 12-05 | Schema Prisma 7 (`prisma.config.ts`, `pg` adapter), migrasi, seed idempoten, auth & socket token. |
| 2026-12-06 s.d. 12-10 | REST room, join idempoten, riwayat room, validasi URL anti-SSRF, query chat. |
| 2026-12-11 s.d. 12-17 | Socket sync, heartbeat in-memory, presence, host disconnect auto-pause, kick/mute, tutup room. |
| 2026-12-18 s.d. 12-22 | Chat, reaksi, Tandai Momen (CRUD + ekspor catatan), mode baca-saja room tertutup. |
| 2026-12-23 s.d. 12-25 | UI polish, state error, responsif 360px, mulai kerangka pitch deck & rekam segmen demo parsial. |
| 2026-12-26 | Tes lengkap (unit, integrasi, E2E MP4 lokal + CDP throttling), lint, typecheck, build. |
| 2026-12-27 | Finalisasi video demo dan pitch deck. |
| 2026-12-28 | Dry-run akhir dan target submission. |
| 2026-12-29 s.d. 12-30 | Buffer perbaikan minor sebelum deadline 30 Des. Tidak dipakai untuk fitur baru. |

Tanggal lomba: 15 Januari 2027 pengumuman finalis, 18 Januari technical meeting, 20–22 Januari final, 27 Januari pengumuman pemenang.

---

## 19. Metrik dan pengujian

| Metrik | Target | Cara ukur |
|---|---|---|
| Drift terkoreksi | <0,3 detik dalam 3 detik | Log Playwright (MP4 lokal) dengan CDP network throttling + `performance.now()` |
| Broadcast latency | p95 <100 ms | Pengukuran end-to-end di client test (`t_recv - t_send` dengan clock harness terkalibrasi) |
| Beban | 20 room × 10 user tanpa error | Skrip `socket.io-client` |
| Build | `pnpm build` sukses | Verifikasi lokal sebelum commit final |
| Error rate | 0 error pada alur E2E utama | Playwright report |

---

## 20. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Internet mati saat demo | Room demo memakai `public/demo/sample.mp4` dan `hls.js` ter-bundle lokal. YouTube tetap butuh internet dan dijelaskan sebagai mode online. |
| YouTube IFrame API tidak punya event seek | Polling `getCurrentTime()` tiap 500 ms pada host dan verifikasi awal pada spike; MP4/HLS tetap menjadi fallback deterministik. |
| Drift pada koneksi lambat | Clock offset gaya NTP (RTT terendah) + `serverTime` + paksa seek >2 detik, diuji via CDP throttling. |
| Guest autoplay diblokir | Tombol "Mulai ikut nonton" sekali. |
| Socket putus atau token 300s habis | Callback `auth` mengambil token baru di tiap reconnect; host putus memicu auto-pause 5 detik agar guest tetap sinkron saat host kembali. |
| Kode dianggap bukan orisinal | Source ditulis sendiri. Referensi arsitektur (OpenTogetherTube / stremio-watch-together) dicantumkan secara transparan di `README.md`. |

---

## 21. Definition of Done

Fitur selesai jika:

1. Ada bukti jalan di browser via Playwright (termasuk simulasi koneksi lambat).
2. Ada tes happy path, input invalid, otorisasi negatif guest/non-member, dan error.
3. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` sukses.
4. Fungsi non-trivial punya komentar kontrak.
5. Tidak menambah fitur di luar P0 tanpa keputusan tertulis.

---

## 22. Sumber dan batas verifikasi

Sumber:

- Guidebook Traspac Competition 2027 halaman 3–10: ketentuan, bidang, teknis, dan penilaian.
- Dokumentasi resmi Prisma 7 (konfigurasi `prisma.config.ts`, `@prisma/adapter-pg`, dan pemuatan `.env` eksplisit).

Belum diverifikasi (akan dicek saat implementasi & spike):

- Versi minor/patch eksak paket npm pada saat `pnpm install` dijalankan di lingkungan proyek.
- Perilaku polling seek YouTube IFrame API dan bundling lokal `hls.js` pada `react-player` 3.4.x saat spike 29 Nov–1 Des.
- Ketersediaan internet saat technical meeting dan final.
- Interpretasi juri terhadap batas "orisinal".
- Kompatibilitas Safari iOS; sengaja masuk P2.
