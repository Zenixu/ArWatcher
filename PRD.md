# PRD — ArWatcher

| Field | Nilai |
|---|---|
| Nama produk | ArWatcher |
| Versi dokumen | 1.2 — Tema gelap/terang + halaman auth dua kolom |
| Tanggal | 2026-12-07 |
| Kategori lomba | Web/Mobile Apps |
| Tema karya | Sosial / Kehidupan Sehari-hari |
| Tema lomba | "Innovate to Elevate the Future with Tech" |
| Status | MVP berjalan: landing, dashboard, room, pengaturan, upload lokal, antrean tonton, notifikasi chat |

---

## 1. Ringkasan

ArWatcher adalah aplikasi web nonton bareng berbasis room privat berkode. Satu user menjadi host dan mengontrol playback. User lain bergabung lewat kode room 6 karakter, lalu posisi video mereka mengikuti host secara real-time.

Aplikasi menyediakan chat mengambang, notifikasi pesan saat chat tertutup, daftar peserta, reaksi emoji, penanda momen bertimestamp, antrean tonton, unggah film/subtitle lokal, serta riwayat dan ekspor catatan sesi.

Nilai utama: menghilangkan jarak saat menonton bersama. Digunakan untuk teman, keluarga, dan kelompok belajar.

Pembeda dibanding produk sejenis: **Tandai Momen** yang terintegrasi dengan **riwayat room dan ekspor catatan**. Peserta menandai detik tertentu disertai catatan singkat, host melompat ke momen itu untuk semua orang, lalu room dapat dibuka kembali dalam mode baca-saja dan catatannya diekspor sebagai Markdown/JSON.

Sumber video: YouTube, klip demo lokal (`/demo/*`), MP4/WebM hasil unggahan, dan HLS (`m3u8`) eksternal HTTPS yang dinyatakan legal oleh pembuat room.

---

## 2. Konteks dan masalah

Skenario yang ingin diselesaikan (asumsi kebutuhan pengguna, belum diukur lewat survei formal):

- Video diputar masing-masing, lalu video call terpisah.
- Posisi video tidak sinkron; ada yang tertinggal atau mendahului.
- Host harus bilang manual "pause sebentar" lewat chat.
- Momen penting sulit ditandai, dibahas ulang, dan dirangkum setelah sesi belajar selesai.
- Film yang ingin ditonton tersebar di banyak tautan; tidak ada antrean bersama.

Solusinya: satu room privat, satu sumber video, satu host, antrean tonton, penanda momen bersama, dan catatan sesi yang dapat diekspor.

---

## 3. Analisis kompetitor

Perbandingan posisi produk terhadap aplikasi nonton bareng sejenis (berdasarkan fitur publik masing-masing produk):

| Aspek | Watch2Gether | Teleparty | Hyperbeam | ArWatcher |
|---|---|---|---|---|
| Butuh ekstensi browser | Tidak | Ya (Chrome/Edge) | Tidak | Tidak |
| Kontrol playback terpusat | Bebas/opsional | Bebas/opsional | Virtual browser bersama | **Host-only strict** + auto-pause saat host putus |
| Penanda momen bertimestamp | Tidak ada | Tidak ada | Tidak ada | **Ada (Tandai Momen)** tersinkron dengan `expectedPositionSec` |
| Arsip & ekspor catatan belajar | Tidak ada | Tidak ada | Tidak ada | **Ada** (riwayat room + ekspor Markdown/JSON) |
| Antrean tonton bersama | Terbatas | Tidak ada | Tidak ada | **Ada** (request guest, keputusan host, auto-advance) |
| Fokus penggunaan | Nonton santai | Streaming OTT berbayar | Browsing bersama | **Nonton bareng & belajar diskursif** |
| Demo lokal tanpa internet | Tidak | Tidak | Tidak | **Ya** (klip MP4 lokal + PostgreSQL lokal) |

Keunggulan utama ArWatcher untuk skenario edukasi dan diskusi adalah kombinasi kontrol host yang ketat, penanda momen bertimestamp, antrean tonton, dan persistensi catatan pasca-sesi.

---

## 4. Tujuan produk

| Tujuan | Ukuran keberhasilan |
|---|---|
| Sinkronisasi playback | Drift kembali <0,3 detik dalam 3 detik setelah event host (Playwright + CDP network throttling). |
| Kemudahan masuk room | Login sekali, lalu gabung dengan kode 6 karakter. |
| Keterlibatan & nilai belajar | Tiap room punya chat, notifikasi chat, daftar peserta, reaksi, Tandai Momen, antrean tonton, serta riwayat + ekspor catatan. |
| Demonstrasi lomba | `pnpm dev` menyalakan database, migrasi, seed idempoten, Next.js, dan socket server. |
| Upload tanpa transcode | Film MKV/MOV di-remux ke MP4 dengan `ffmpeg -c copy`; hanya audio yang tidak kompatibel yang di-encode. |

Trade-off yang disadari: user wajib register/login di P0. Guest join tanpa akun masuk P1.

---

## 5. Keselarasan lomba

Ketentuan guidebook: peserta individu, satu bidang lomba, karya orisinal belum pernah ikut lomba lain, tidak ada unsur SARA/pornografi/kekerasan/pelanggaran hukum, source code dilampirkan, upload ke GitHub, dan submission berisi video + pitch deck + software system. Deadline 30 Desember 2026.

| Aspek | Bobot | Respons ArWatcher |
|---|---:|---|
| Performa Sistem | 10 | Payload kecil, broadcast per room, heartbeat in-memory tanpa DB write tiap 3 detik. |
| Pengetahuan Dasar Code | 10 | TypeScript strict dari UI sampai server; alur auth, clock sync, dan drift terstruktur. |
| Penggunaan Database | 10 | PostgreSQL + Prisma 7 (`@prisma/adapter-pg`); query user, room, member, chat, bookmark. |
| Kerapihan Code | 10 | ESLint + Prettier, komentar kontrak fungsi, tanpa duplikasi/kode mati. |
| Logika Code | 15 | Estimasi clock offset gaya NTP (RTT terendah) + koreksi drift adaptif + antrean server-side. |
| User Interface | 15 | Landing, dashboard, player, peserta, chat mengambang, penanda momen, reaksi, moderasi, riwayat, mode baca-saja. |
| Keamanan Aplikasi | 10 | bcrypt, cookie httpOnly, socket token 300 detik, proteksi SSRF, validasi upload, keanggotaan room. |
| Easy Development | 10 | `pnpm dev` satu perintah, `.env.example`, seed idempoten (host + guest + room demo). |
| Kreativitas Ide | 10 | Sosial + pendidikan lewat Tandai Momen, antrean tonton, dan ekspor catatan diskusi. |
| **Total** | **100** | |

---

## 6. Persona

### Rani — siswa kelas 12

Belajar bareng lewat video edukasi YouTube. Punya laptop dan koneksi rumahan yang kadang lambat. Setelah login, ia masuk room dengan kode 6 karakter, menandai bagian yang membingungkan, mengirim film tambahan ke antrean, dan mengekspor catatan setelah belajar.

### Dimas — host room

Mengontrol video, pause untuk diskusi, memoderasi room, memilih tontonan dari antrean, dan melompat ke detik penanda momen saat ada pertanyaan peserta.

---

## 7. Ruang lingkup

### P0 — Wajib di MVP

| # | Fitur | Status |
|---|---|---|
| 1 | Register dan login email + password. | Selesai |
| 2 | Buat room privat berkode dari URL video legal + pernyataan legalitas. | Selesai |
| 3 | Gabung room lewat kode 6 karakter (idempoten; host tetap host). | Selesai |
| 4 | Daftar peserta dan status presence real-time. | Selesai |
| 5 | Sinkronisasi `play`, `pause`, `seek` dari host + auto-pause & banner saat host terputus. | Selesai |
| 6 | Heartbeat host in-memory (persist DB di-debounce 10 detik). | Selesai |
| 7 | Chat teks tersimpan di database dengan paginasi cursor. | Selesai |
| 8 | Reaksi emoji dari whitelist, mengambang tanpa menggeser layout. | Selesai |
| 9 | **Tandai Momen**: tambah, edit/hapus (pembuat atau host), ekspor Markdown/JSON. | Selesai |
| 10 | **Riwayat room milik user**: daftar room yang pernah diikuti, hapus dari riwayat, buka room tertutup mode baca-saja. Daftar dan room publik tampil sebagai grid kartu dengan kotak pencarian (nama, kode, host); tinggi grid dibatasi dua baris dengan scroll sendiri. | Selesai |
| 11 | Moderasi host: kick, mute chat, tutup room. | Selesai |
| 12 | Indikator koneksi, clock sync, dan status "Mengikuti host". | Selesai |
| 13 | **Antrean Tonton**: request guest, keputusan host (`Putar sekarang`/`Berikutnya`/`Tolak`), auto-advance saat video selesai. | Selesai |
| 14 | **Upload lokal**: `.mp4`, `.m4v`, `.mov`, `.mkv`, `.webm`, subtitle `.vtt`/`.srt`; MKV/MOV di-remux ke MP4 tanpa transcode video. | Selesai |
| 15 | Guest: volume lokal, fullscreen, resync, dan HUD auto-hide. | Selesai |
| 16 | **Pengaturan akun**: profil, ukuran teks, ukuran subtitle, kurangi animasi, ganti password, cabut semua sesi. | Selesai |
| 17 | **Pengaturan room**: judul, izin request guest, perpanjang masa aktif 24 jam. | Selesai |
| 18 | **Dashboard** (`/dashboard`): buat room (URL/upload), gabung lewat kode, riwayat room. | Selesai |
| 19 | **Notifikasi chat**: toast mengambang + badge belum dibaca saat chat tertutup. | Selesai |
| 20 | **Akses room**: host memilih Privat (kode) atau Publik (tampil di dashboard semua user). | Selesai |
| 21 | **Satu room aktif per host**: pembuatan room kedua ditolak sampai sesi sebelumnya ditutup. | Selesai |
| 22 | **Halaman 404 ramah** dengan tombol ke dashboard dan daftar room publik. | Selesai |
| 23 | **Picker video YouTube**: cari/pilih lewat thumbnail. Host klik = putar, guest klik = request. Fallback katalog kurasi tanpa API key. | Selesai |
| 25 | **Tema tampilan**: gelap (default) dan terang, dipilih di Pengaturan → Tampilan, tersimpan di preferensi akun dan localStorage. Room tetap gelap. | Selesai |
| 24 | **Terjemahan subtitle YouTube**: pemilih bahasa per-user (15 bahasa) lewat `cc_lang_pref`; pilihan tidak disinkronkan, iframe dimuat ulang di posisi yang sama. | Selesai |

### P1

1. Guest join tanpa akun.
2. Mode diskusi: pause otomatis tiap interval.
3. Transfer host otomatis/manual saat host putus.
4. Vote antrean dan hapus akun.

### P2

1. Voice chat WebRTC.
2. Subtitle upload multi-bahasa dengan pemilih track (YouTube sudah punya pemilih bahasa sendiri).
3. Aplikasi Android/iOS native.
4. Transcode video untuk codec yang tidak didukung browser.

File upload bersifat **sementara per sesi**: disimpan di folder lokal server (`LOCAL_UPLOAD_DIR`), dihapus saat room ditutup, video/subtitle diganti, atau setelah 3 jam tanpa akses. Route media menyegarkan `mtime` file yang sedang diputar (maksimal sekali per menit), jadi film tidak terhapus di tengah sesi.

---

## 8. Arsitektur

```text
Browser (Next.js, port 3000)
   |
   |-- HTTP ----> /api/*  ----> PostgreSQL (Prisma 7 + pg adapter)
   |
   `-- WS ------> Socket.io (port 3001) ----> PostgreSQL (Prisma 7 + pg adapter)
```

Keputusan:

- Socket.io berjalan sebagai proses Node terpisah (`server/index.ts`), bukan di Route Handler Next.js.
- REST session memakai cookie `httpOnly`. Socket memakai token berumur 300 detik dari `POST /api/socket-token`, diambil ulang otomatis lewat callback `auth` setiap connect/reconnect.
- `room:join` hanya membawa `code`; identitas user diambil dari token handshake.
- Aksi real-time dalam room (sync, chat, reaksi, CRUD bookmark, antrean, moderasi, pengaturan room) lewat Socket.io agar broadcast langsung tanpa IPC/Redis. REST dipakai untuk auth, manajemen room/join, riwayat, paginasi chat lama, upload, pengaturan akun, dan ekspor catatan.
- State room aktif adalah **in-memory** di socket server; PostgreSQL menjadi fallback cold-start dan arsip.
- `scripts/dev-db.mjs` memakai PostgreSQL yang sudah berjalan di `DATABASE_URL`, dan baru menyalakan Docker/Podman Compose bila port database belum terbuka.

Struktur folder:

```text
prisma.config.ts
scripts/dev-db.mjs
app/
  page.tsx                        # landing publik
  login/page.tsx
  dashboard/page.tsx
  settings/page.tsx
  room/[code]/page.tsx
  api/auth/{register,login,logout}/route.ts
  api/auth/google/route.ts            # mulai OAuth
  api/auth/google/callback/route.ts   # tukar code, buat/link user, set sesi
  api/socket-token/route.ts
  api/rooms/route.ts
  api/rooms/[code]/route.ts
  api/rooms/[code]/{join,membership,messages,bookmarks,export}/route.ts
  api/media/upload/route.ts
  api/media/[id]/route.ts
  api/user/{settings,password,logout-all}/route.ts
components/
  HomeDashboard.tsx
  RoomClient.tsx
  VideoPlayer.tsx
  ChatPanel.tsx
  MediaRequestPanel.tsx
  ParticipantList.tsx
  ReactionOverlay.tsx
  MomentMarker.tsx
  SettingsClient.tsx
lib/
  db.ts, session.ts, socket-token.ts, sync.ts, validation.ts
  local-media.ts, media-process.ts, upload-client.ts
  constants.ts, format.ts, rate-limit.ts, room-service.ts
server/
  index.ts, room-manager.ts, types.ts
prisma/
  schema.prisma, seed.ts
public/demo/sample.mp4
```

---

## 9. Model data

| Model | Field penting | Constraint & catatan |
|---|---|---|
| `User` | `id`, `email` unique, `passwordHash` (nullable), `googleId` unique (nullable), `displayName`, `sessionVersion`, `preferences` (JSON), `createdAt`, `updatedAt` | email lowercase; `sessionVersion` dipakai untuk mencabut sesi; akun Google tanpa password, akun email tanpa `googleId` |
| `Room` | `id`, `code` unique, `hostId`, `title`, `visibility`, `allowRequests`, `mediaUrl`, `mediaType`, `isPlaying`, `positionSec`, `positionUpdatedAt`, `status`, `expiresAt` | `status = active\|closed`; default `expiresAt = createdAt + 24 jam`; index `hostId`, `[status, expiresAt]` |
| `RoomMember` | `roomId`, `userId`, `role`, `isMuted`, `kickedAt`, `joinedAt` | `@@unique([roomId, userId])`; `role = host\|guest` |
| `Message` | `id`, `roomId`, `userId`, `body`, `createdAt` | index `[roomId, createdAt]` |
| `Bookmark` | `id`, `roomId`, `userId`, `positionSec`, `note`, `createdAt`, `updatedAt` | index `[roomId, positionSec]` |

`preferences` berisi `{ textScale: 100\|110\|120, subtitleSize: 14\|18\|22, reduceMotion: boolean }`.

Alfabet kode room: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. Tanpa `0`, `O`, `1`, `I`.

Contoh query pesan terbaru (dibalik agar tampil kronologis di UI):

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
| POST | `/api/auth/register` | `{ email, password, displayName }` | 201 `{ userId }` | 409 `EMAIL_USED`, 422 `INVALID_INPUT`, 429 `RATE_LIMITED` |
| POST | `/api/auth/login` | `{ email, password }` | 200 Set-Cookie session | 401 `INVALID_CREDENTIALS`, 429 `RATE_LIMITED` |
| GET | `/api/auth/google?next=` | – | 307 ke consent Google + cookie state httpOnly | – |
| GET | `/api/auth/google/callback` | `code`, `state` | 302 ke `next` + Set-Cookie sesi | redirect `/login?error=` (`google_state`, `google_token`, `google_profile`) |
| POST | `/api/auth/logout` | – | 204 | – |
| POST | `/api/socket-token` | – | 200 `{ token, expiresIn: 300 }` | 401 `UNAUTHENTICATED` |
| GET | `/api/rooms` | – | 200 `{ rooms }` (kode, peran, status, host, jumlah bookmark/pesan/peserta, `expiresAt`) | 401 `UNAUTHENTICATED` |
| GET | `/api/rooms/public` | – | 200 `{ rooms }` room publik aktif milik host lain | 401 `UNAUTHENTICATED` |
| GET | `/api/youtube/search?q=` | – | 200 `{ items, source: "youtube"\|"curated" }` | 401, 429 `RATE_LIMITED` |
| POST | `/api/rooms` | `{ title, visibility, mediaUrl, legalConfirmed }` | 201 `{ code, title, visibility, mediaType, expiresAt }` | 409 `ACTIVE_ROOM_EXISTS`, 422 `INVALID_MEDIA_URL` / `LEGAL_CONFIRM_REQUIRED` |
| GET | `/api/rooms/[code]` | – | 200 info minimal; member mendapat `mediaUrl`, `hostId`, `role`, `isMuted`, `expiresAt` | 404 `ROOM_NOT_FOUND`, 403 `ROOM_KICKED` |
| POST | `/api/rooms/[code]/join` | – | 200 `{ role }` (idempoten) | 404, 403 `ROOM_KICKED`, 409 `ROOM_CLOSED`, 429 |
| DELETE | `/api/rooms/[code]/membership` | – | 200 `{ deleted: "room" \| "membership" }` | 401, 403, 404 |
| GET | `/api/rooms/[code]/messages?cursor=` | – | 200 `{ messages, nextCursor }` | 403 `FORBIDDEN`, 404 |
| GET | `/api/rooms/[code]/bookmarks` | – | 200 `{ bookmarks }` | 403 `FORBIDDEN`, 404 |
| GET | `/api/rooms/[code]/export?format=md\|json` | – | 200 file/payload catatan room & bookmark | 403 `FORBIDDEN`, 404 |
| POST | `/api/media/upload?kind=video\|subtitle&name=` | raw body file | 200 `{ url, kind, fileName, size, remuxed, durationSec?, videoCodec? }` | 401, 413 `FILE_TOO_LARGE`, 422 `INVALID_UPLOAD` / `INVALID_MEDIA`, 429, 503 `MEDIA_TOOL_MISSING`, 507 |
| GET | `/api/media/[id]` | header `Range` opsional | 200/206 stream file (`Accept-Ranges: bytes`) | 404 |
| GET | `/api/user/settings` | – | 200 `{ user, preferences }` | 401, 404 |
| PATCH | `/api/user/settings` | `{ displayName?, preferences? }` | 200 `{ user, preferences }` | 401, 422 |
| POST | `/api/user/password` | `{ currentPassword, newPassword }` | 200 `{ ok: true }`, sesi lain dicabut | 401, 422 |
| POST | `/api/user/logout-all` | – | 200 `{ ok: true }` | 401 |

Aturan tambahan REST:

- Semua endpoint selain register/login butuh session cookie.
- **Tidak ada duplikasi data awal**: saat room aktif, pesan terbaru (50) dan bookmark dikirim sekali lewat `room:state`. `GET /api/rooms/[code]` tidak mengembalikan pesan atau bookmark, dan tidak membocorkan info room privat ke non-member.
- Kedaluwarsa room dicek lazy pada `GET /api/rooms`, `GET /api/rooms/[code]`, `POST /api/rooms/[code]/join`, dan `room:join`.
- Rate limit: login/register 10/menit/IP; join 20/menit/IP; upload 10 per 10 menit per user.
- `DELETE membership`: guest hanya menghapus keanggotaannya sendiri (bisa gabung lagi dengan kode); host menghapus room beserta anggota, pesan, dan bookmark (cascade).

---

## 11. Kontrak Socket.io

Client memakai refresh token otomatis saat connect dan reconnect:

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
| `clock:ping` | `{ t0 }` | Sampel clock offset (5× saat connect, ulang tiap 30 detik) |
| `room:join` | `{ code }` | Token di `auth`; wajib member, `kickedAt == null`, `status === "active"` |
| `sync:action` | `{ action: "play"\|"pause"\|"seek", positionSec, clientTimeMs }` | Hanya host |
| `sync:heartbeat` | `{ positionSec, clientTimeMs }` | Hanya host, tiap 3 detik saat `isPlaying` |
| `chat:send` | `{ body }` | Member tidak di-mute; maks 500 karakter, 1 event/detik |
| `reaction:send` | `{ emoji }` | Member tidak di-mute; whitelist 6 emoji, 5 event/detik |
| `mark:add` | `{ positionSec, note }` | Member tidak di-mute; `positionSec` = `expectedPositionSec`; maks 120 karakter, 1 event/3 detik |
| `mark:update` | `{ bookmarkId, note }` | Pembuat bookmark atau host |
| `mark:delete` | `{ bookmarkId }` | Pembuat bookmark atau host |
| `media:request` | `{ mediaUrl }` | Guest mengirim usulan tonton; 1 request/5 detik; masuk antrean `pending` |
| `media:decision` | `{ requestId, mediaUrl, accept }` | Hanya host; `accept: true` langsung mengganti media, `false` menolak |
| `media:set` | `{ mediaUrl }` | Hanya host; ganti media langsung |
| `queue:next` | `{ requestId }` | Hanya host; tandai item `accepted` tanpa memutar sekarang |
| `queue:advance` | – | Hanya host; putar item `accepted` berikutnya (dipicu saat video selesai) |
| `subtitle:set` | `{ subtitleUrl }` | Hanya host; URL upload `.vtt` |
| `room:update` | `{ title?, allowRequests? }` | Hanya host; judul 2–60 karakter |
| `room:extend` | – | Hanya host; `expiresAt += 24 jam` |
| `member:kick` | `{ targetUserId }` | Hanya host; target bukan host |
| `member:mute` | `{ targetUserId, muted }` | Hanya host; target bukan host |
| `room:close` | – | Hanya host; set `status = "closed"`, pause, broadcast `room:closed` |
| `room:leave` | – | Keluar socket room |

Server → client:

| Event | Payload |
|---|---|
| `clock:pong` | `{ t0, serverTime }` |
| `room:state` | `{ room, members, messages, bookmarks, hostOnline, serverTime }`; `room` memuat `title`, `allowRequests`, `mediaUrl`, `mediaType`, `subtitleUrl`, `queue`, `positionSec`, `expiresAt` |
| `sync:state` | `{ action: "play"\|"pause"\|"seek"\|"heartbeat", isPlaying, positionSec, serverTime, hostId }` |
| `sync:ack` | `{ action, serverTime }` |
| `chat:new` | `{ message }` |
| `reaction:new` | `{ emoji, userId }` |
| `mark:new` / `mark:updated` | `{ bookmark }` |
| `mark:deleted` | `{ bookmarkId }` |
| `presence:update` | `{ members }` |
| `queue:update` | `{ queue }` |
| `media:request:queued` | `{ message }` |
| `media:request:resolved` | `{ requestId, accepted }` |
| `media:changed` | `{ mediaUrl, mediaType, by, removedMediaUrl }` |
| `subtitle:changed` | `{ subtitleUrl, by }` |
| `room:settings` | `{ title, allowRequests }` |
| `room:extended` | `{ expiresAt }` |
| `room:host_status` | `{ online, autoPaused }` |
| `room:kicked` | `{ reason }` |
| `room:muted` | `{ muted }` |
| `room:closed` | `{ closedAt }` |
| `room:error` | `{ code, message }` |

`presence:update` berisi user yang sedang terhubung via socket. Ini berbeda dengan `RoomMember` di database, yang permanen untuk riwayat room (kecuali `kickedAt`).

---

## 12. Algoritma sinkronisasi

### Estimasi clock offset (NTP sederhana)

Client mengirim `clock:ping` dengan `t0 = Date.now()`, server membalas `clock:pong` berisi `{ t0, serverTime }`. Saat diterima pada `t1 = Date.now()`:

```text
rtt = t1 - t0
offsetSample = serverTime - (t0 + rtt / 2)
```

Client mengambil 5 sampel saat mulai terhubung (ulang tiap 30 detik), lalu memilih `clockOffsetMs` dari sampel dengan **RTT terkecil** untuk meminimalkan bias asimetri jaringan.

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
| 0,3–2 detik | `playbackRate` untuk MP4/HLS. YouTube memakai langkah 0,25; jika tidak presisi, tunggu atau klik Resync. |
| > 2 detik | Paksa `seekTo(expectedPositionSec)` |

### Aturan sumber kebenaran dan edge case

- **Sumber kebenaran**: state **in-memory** di socket server selama room aktif, termasuk untuk late joiner yang menerima posisi ekstrapolasi terkini di `room:state`. PostgreSQL hanya fallback cold-start bila socket server restart.
- Heartbeat 3 detik memperbarui state in-memory dan mem-broadcast `sync:state` (`action: "heartbeat"`, `isPlaying` aktual).
- Persist ke DB di-debounce 10 detik, dan segera saat `pause`, `seek`, `room:close`, atau host disconnect.
- **Masa aktif bergulir**: `expiresAt` diperpanjang menjadi `now + 24 jam` setiap ada user join dan saat user terakhir keluar. Room kosong tidak langsung hilang; masih bisa dibuka lagi di hari yang sama, lalu ditutup lazy setelah 24 jam tanpa kunjungan.
- **Host putus**: jika socket host tidak kembali dalam 5 detik, server menjeda room (`isPlaying = false`), persist, lalu mengirim `sync:state` (`action: "pause"`) dan `room:host_status` (`{ online: false, autoPaused: true }`). Guest melihat banner *"Host terputus — playback dijeda sementara menunggu host kembali"*.
- **Guest buffering**: koreksi drift ditunda selama buffering, **kecuali** ada `seek` paksa dari host — guest tetap seek lalu `play()`. Event `canplay`/`playing` membersihkan state buffering agar pemutaran tidak macet.
- **Deteksi seek YouTube**: IFrame API tidak punya event `seek`. Host mem-polling `getCurrentTime()` tiap 500 ms dan memicu `sync:action` (`seek`) jika selisih terhadap progresi melebihi 1,5 detik.
- Kontrol guest dinonaktifkan; tersedia tombol **Resync**.
- Autoplay guest bisa diblokir browser: tampilkan tombol "Mulai ikut nonton" sekali.
- Tab ganda satu user: socket terakhir menang; socket lama dikeluarkan dari room.

---

## 13. UI/UX

Rute:

| Rute | Isi |
|---|---|
| `/` | Landing publik: penjelasan produk, cuplikan player, gabung lewat kode. |
| `/login` | Masuk/daftar email + password, tombol Lanjutkan dengan Google, tombol isi akun demo host/guest. |
| `/dashboard` | Buat room dua langkah (nama + akses, lalu sumber video), daftar room publik, gabung lewat kode, riwayat room dengan filter dan hapus. |
| `/room/[code]` | Ruang nonton: player, peserta, chat, momen, antrean, reaksi. |
| `/settings` | Tab Profil, Tampilan (ukuran teks/subtitle, kurangi animasi), Keamanan (ganti password, cabut sesi). |

Ruang nonton punya dua mode:

- **Aktif (`status = active`)**: player sinkron, kontrol host-only, kode room + salin link, banner status host/koneksi, daftar peserta (kick/mute khusus host), chat real-time + muat pesan lama, panel Tandai Momen, antrean tonton, area reaksi melayang, tombol tutup room (host).
- **Baca-saja (`status = closed`)**: dibuka dari riwayat untuk membaca arsip chat, meninjau penanda momen, dan mengunduh ekspor catatan tanpa sync aktif.

Aturan interaksi:

- Penanda dibuat memakai `expectedPositionSec` agar tidak bergeser oleh drift lokal.
- Klik penanda oleh host mengirim `sync:action` (`seek`) untuk seluruh room; guest hanya menyorot catatan.
- Pembuat penanda atau host dapat mengubah/menghapus penanda saat room aktif.
- Panel pengaturan room, chat, dan pengaturan akun tampil **mengambang** (glass, blur) dan tidak menggeser layout player. Di mobile menjadi bottom sheet/tab.
- Reaksi emoji terbang sebagai overlay absolut; tidak menambah tinggi layout.
- Chat tertutup + pesan baru dari peserta lain → toast mengambang 4,5 detik (klik untuk membuka chat) dan titik merah di tombol/tab Chat sampai chat dibuka.
- Guest HUD: volume lokal, fullscreen, resync, status; auto-hide setelah sentuhan.

Aturan visual & aksesibilitas:

- Responsif mulai 360 px; target sentuh minimal 44×44 px.
- Kontras minimal WCAG AA.
- Tiap layar punya state loading, empty, error, sukses.
- Animasi 150–300 ms, hormati `prefers-reduced-motion` dan setelan kurangi animasi.
- Pakai `motion`. Emoji hanya untuk reaksi, bukan ikon UI.
- Atribusi **Big Buck Bunny — Blender Foundation (CC-BY 3.0)** tampil di panel kredit room demo dan `README.md`.
- Browser utama: Chrome/Edge desktop dan Chromium Android. Safari iOS masuk P2 karena aturan autoplay/fullscreen sendiri.

---

## 14. Standar kode

- TypeScript strict.
- Satu fungsi satu tanggung jawab. Fungsi >40 baris atau >3 level nesting dipecah.
- Nama verb-noun: `validateRoomCode`, `broadcastSyncState`.
- Tanpa magic number/string; simpan sebagai konstanta bernama di `lib/constants.ts`.
- Tiap fungsi publik dan non-trivial punya komentar berisi tujuan, parameter, return, dan error yang dilempar.
- Komentar menjelaskan mengapa, bukan menarasikan kode.
- Dilarang `catch {}` kosong, `console.log` debug, import tak terpakai, duplikasi blok dua kali atau lebih.
- ESLint + Prettier dijalankan pada file yang disentuh.

---

## 15. Keamanan

- Password di-hash bcrypt (`bcryptjs`).
- Session REST di cookie `httpOnly`, `sameSite: "lax"`, `secure` di production; `sessionVersion` mencabut sesi lama.
- Socket token berumur 300 detik dari `POST /api/socket-token`, di-refresh otomatis tiap reconnect; cookie httpOnly tidak dibaca JavaScript.
- Tidak memakai Keycloak di MVP: OIDC/MFA menambah server Java, DB sendiri, dan konfigurasi realm, tidak sebanding untuk skala lomba.
- Semua endpoint room & socket memverifikasi `RoomMember` dan `kickedAt == null`.
- Hanya host yang boleh `sync:action`, `sync:heartbeat`, `media:set`, `media:decision`, `queue:next`, `queue:advance`, `subtitle:set`, `room:update`, `room:extend`, `member:kick`, `member:mute`, `room:close`.
- Validasi URL & mitigasi SSRF:
  - URL eksternal wajib `https://`; tolak `javascript:`, `data:`, `http://`, IP privat/loopback, dan userinfo (`user:pass@`).
  - Pengecualian demo lokal: `/demo/[a-zA-Z0-9_-]+\.mp4`, ditolak jika mengandung `..`.
  - Host YouTube hanya `youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtu.be`.
  - `mediaType` (`youtube | mp4 | hls`) diturunkan **sepenuhnya oleh server** dari host/path/ekstensi — tanpa outbound HTTP fetch/HEAD ke URL input user.
  - Opsional env `ALLOWED_MEDIA_HOSTS` untuk membatasi domain eksternal.
  - Pembuat room wajib mencentang pernyataan legalitas (`legalConfirmed: true`).
  - Embed YouTube yang dimatikan pemiliknya ditolak dengan pesan jelas.
- Upload lokal:
  - Ekstensi di-whitelist; nama file asli tidak dipakai sebagai path.
  - Nama file server `<uuid>.(mp4|webm|vtt)`; path traversal tidak mungkin.
  - Body di-stream ke disk dengan batas byte (video 3 GiB, subtitle 2 MiB), cek ruang disk minimal 2 GiB.
  - `ffprobe` memvalidasi container/codec sebelum file disajikan.
- Chat dan catatan bookmark dirender sebagai teks, bukan HTML.
- Emoji dibatasi whitelist.
- Rate limit REST (login/register 10/menit/IP; join 20/menit/IP; upload 10/10 menit/user) dan rate limit socket sesuai §11.
- CORS socket hanya origin aplikasi sendiri.
- Error tidak membocorkan query atau detail internal.

---

## 16. Stack dan versi

Versi aktual di `package.json` (7 Des 2026):

| Lapisan | Pilihan | Versi | Catatan |
|---|---|---|---|
| Runtime | Node.js | ≥22 LTS | Node 20 EOL April 2026 |
| Bahasa | TypeScript | ^5.9 strict | |
| Frontend | Next.js | ^16.4.6 (App Router, React 19) | |
| Styling | Tailwind CSS | ^4.3 (`@tailwindcss/postcss`) | Lightning CSS: jangan tulis `-webkit-backdrop-filter` ganda, properti bisa dibuang |
| ORM & Driver | Prisma + `@prisma/client` + `@prisma/adapter-pg` + `pg` + `dotenv` | ^7.10 | `prisma.config.ts`, adapter PG, load `.env` eksplisit |
| Database | PostgreSQL | 16+ (lokal diuji 18.6; Docker/Podman opsional) | `scripts/dev-db.mjs` memakai DB yang sudah jalan bila port terbuka |
| Auth | `bcryptjs` + `jose` | ^3 / ^6 | JWT socket token, cookie session |
| Real-time | `socket.io` + `socket.io-client` | ^4.8 | |
| Player | `react-player` + `hls.js` | ^3.4 + ^1.7 | `hls.js` di-bundle lokal |
| Ikon | `lucide-react` | ^1.83 | |
| Validasi | `zod` | ^4.6 | |
| Animasi | `motion` | ^14 | |
| Unit test | `vitest` | ^5.1 | |
| E2E | `@playwright/test` | ^1.65 | |
| Proses dev | `concurrently` + `tsx` | ^10 / ^4.23 | |
| Media | `ffmpeg` / `ffprobe` di host | eksternal | Wajib untuk upload; remux `-c copy` |

Strategi pengujian:

- Unit: Vitest untuk `lib/sync.ts` (NTP offset + drift) dan `lib/validation.ts`.
- Integrasi socket: `socket.io-client` terhadap socket server lokal (auth, idempotensi join, otorisasi, broadcast).
- E2E: Playwright memakai MP4 lokal (`/demo/sample.mp4`) agar deterministik tanpa internet, plus CDP network throttling. Tiga alur: sinkronisasi host/guest + chat + momen, upload dashboard → room, dan notifikasi chat saat panel tertutup.
- Tidak memakai supertest untuk Route Handler Next.js.

---

## 17. Cara menjalankan

Prasyarat: Node.js ≥22 LTS, pnpm, PostgreSQL 16+ (lokal atau Docker/Podman), dan `ffmpeg`/`ffprobe` untuk upload film.

```bash
cp .env.example .env && pnpm dev
```

Urutan `pnpm dev`:

1. `node scripts/dev-db.mjs` — pakai PostgreSQL di `DATABASE_URL` bila port terbuka; jika tidak, coba `docker compose up -d --wait db`, lalu `podman`.
2. `prisma migrate deploy`
3. `prisma db seed` (idempoten, `upsert`)
4. `concurrently "next dev" "tsx watch server/index.ts"`

Isi `.env.example`:

```text
DATABASE_URL=postgresql://arwatcher:arwatcher@localhost:5432/arwatcher
SESSION_SECRET=replace_with_random_32_bytes
SOCKET_TOKEN_SECRET=replace_with_random_32_bytes
SOCKET_PORT=3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
DEMO_VIDEO_URL=/demo/sample.mp4
# Upload sementara; di server deploy arahkan ke disk, mis. /var/lib/arwatcher/uploads
LOCAL_UPLOAD_DIR=
# Opsional: pencarian YouTube penuh di picker. Tanpa key, picker memakai katalog kurasi.
YOUTUBE_API_KEY=
```

Seed demo (idempoten):

- Host demo: `demo@arwatcher.local` / `ArWatcherDemo2026!` (bebas membuat room)
- Host room demo: `room@arwatcher.local` / `ArWatcherDemo2026!` (pemilik `DEMK42`)
- Guest: `guest@arwatcher.local` / `ArWatcherDemo2026!` (sudah terdaftar di room demo)
- Room demo: `DEMK42`, `mediaUrl = /demo/sample.mp4`, berisi 2 pesan chat dan 2 bookmark.
- `public/demo/sample.mp4`: klip pendek Big Buck Bunny (CC-BY 3.0), ≤15 MB.

Batasan upload lokal:

| Item | Nilai |
|---|---|
| Format video | `.mp4`, `.m4v`, `.mov`, `.mkv`, `.webm` |
| Format subtitle | `.vtt`, `.srt` (SRT dikonversi ke VTT) |
| Ukuran video maks | 3 GiB per file |
| Ukuran subtitle maks | 2 MiB |
| Ruang disk minimum | 2 GiB |
| Retensi | 3 jam sejak terakhir diputar/diakses; dihapus saat room ditutup atau media diganti |
| Rate limit | 10 upload / 10 menit / user |

Catatan deploy: box kecil (mis. 20 GiB disk) tetap perlu dihitung untuk batas 3 GiB per file; pindahkan file ke object storage sebelum deploy publik bila upload dipakai ramai-ramai.

---

## 18. Milestone

| Tanggal | Target | Status 7 Des 2026 |
|---|---|---|
| 2026-11-29 s.d. 12-01 | Spike sinkronisasi: socket + clock NTP + drift + YouTube seek polling + `hls.js` lokal. | Selesai |
| 2026-12-02 s.d. 12-05 | Schema Prisma 7, migrasi, seed, auth & socket token. | Selesai |
| 2026-12-06 s.d. 12-10 | REST room, join idempoten, riwayat, validasi URL anti-SSRF, chat. | Selesai |
| 2026-12-11 s.d. 12-17 | Socket sync, heartbeat, presence, auto-pause, kick/mute, tutup room. | Selesai lebih awal |
| 2026-12-18 s.d. 12-22 | Chat, reaksi, Tandai Momen, ekspor, mode baca-saja. | Selesai lebih awal |
| 2026-12-23 s.d. 12-25 | UI polish, state error, responsif 360 px, pitch deck & demo parsial. | Sedang berjalan |
| 2026-12-26 | Tes lengkap (unit, integrasi, E2E), lint, typecheck, build. | Sebagian (unit, integrasi, 3 E2E hijau) |
| 2026-12-27 | Finalisasi video demo dan pitch deck. | Belum |
| 2026-12-28 | Dry-run akhir dan target submission. | Belum |
| 2026-12-29 s.d. 12-30 | Buffer perbaikan minor sebelum deadline. Tanpa fitur baru. | Belum |

Tanggal lomba: 15 Januari 2027 pengumuman finalis, 18 Januari technical meeting, 20–22 Januari final, 27 Januari pengumuman pemenang.

---

## 19. Metrik dan pengujian

| Metrik | Target | Cara ukur |
|---|---|---|
| Drift terkoreksi | <0,3 detik dalam 3 detik | Playwright (MP4 lokal) + CDP throttling + `performance.now()` |
| Broadcast latency | p95 <100 ms | Pengukuran end-to-end di client test |
| Beban | 20 room × 10 user tanpa error | Skrip `socket.io-client` |
| Build | `pnpm build` sukses | Verifikasi lokal sebelum commit final |
| Error rate | 0 error pada alur E2E utama | Playwright report |

---

## 20. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Internet mati saat demo | Room demo memakai `public/demo/sample.mp4` dan `hls.js` lokal. YouTube tetap butuh internet dan dijelaskan sebagai mode online. |
| YouTube IFrame API tidak punya event seek | Polling `getCurrentTime()` 500 ms di host; MP4/HLS jadi fallback deterministik. |
| Drift pada koneksi lambat | Clock offset gaya NTP (RTT terendah) + `serverTime` + paksa seek >2 detik, diuji via CDP throttling. |
| Guest macet setelah host seek | Seek paksa menembus state buffering; `canplay` membersihkan buffering; ada regression test E2E. |
| Guest autoplay diblokir | Tombol "Mulai ikut nonton" sekali. |
| Socket putus / token 300 detik habis | Callback `auth` mengambil token baru tiap reconnect; host putus memicu auto-pause 5 detik. |
| Disk server penuh karena upload | Batas per file, cek ruang disk, sweep tiap jam (retensi 3 jam sejak akses terakhir), hapus saat room ditutup/media diganti. |
| Box deploy kecil (20 GiB) | Turunkan batas upload atau pakai object storage sebelum deploy publik. |
| Test integrasi bergantung room seed | Room `DEMK42` bisa tertutup karena dipakai manual; `pnpm db:seed` memulihkan. Kandidat perbaikan: test membuat room sendiri. |
| Kode dianggap bukan orisinal | Source ditulis sendiri. Referensi arsitektur umum (OpenTogetherTube, stremio-watch-together) dicantumkan transparan di `README.md`. |

---

## 21. Definition of Done

Fitur selesai jika:

1. Ada bukti jalan di browser via Playwright (termasuk simulasi koneksi lambat).
2. Ada tes happy path, input invalid, otorisasi negatif guest/non-member, dan error.
3. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build` sukses.
4. Fungsi non-trivial punya komentar kontrak.
5. Tidak menambah fitur di luar P0 tanpa keputusan tertulis.

---

## 22. Sumber dan batas verifikasi

Sumber:

- Guidebook Traspac Competition 2027 halaman 3–10: ketentuan, bidang, teknis, dan penilaian.
- Dokumentasi resmi Prisma 7 (`prisma.config.ts`, `@prisma/adapter-pg`, pemuatan `.env` eksplisit).
- Dokumentasi Next.js 16, Tailwind CSS v4, Socket.io 4, react-player 3.

Belum diverifikasi:

- Perilaku polling seek YouTube IFrame API pada semua jenis video/embed.
- Ketersediaan internet saat technical meeting dan final.
- Interpretasi juri terhadap batas "orisinal".
- Kompatibilitas Safari iOS; sengaja masuk P2.
- Uji beban 20 room × 10 user belum dijalankan.
- Deploy ke box/instabox belum dilakukan; storage masih disk lokal.

---

## 23. Riwayat revisi

| Versi | Tanggal | Perubahan |
|---|---|---|
| 0.5 | 2026-11-29 | Revisi antrean tonton, pengaturan akun & room, upload lokal. |
| 0.6 | 2026-12-07 | Sinkron dengan implementasi: dashboard, landing, rute media/membership/user, event socket lengkap, aturan buffering guest, notifikasi chat, batas upload, koreksi stack & cara menjalankan. |
| 0.7 | 2026-12-07 | Room v2: token warna landing dipakai di room; sinkronisasi track CC YouTube dihapus (guest memakai subtitle upload). |
| 0.8 | 2026-12-07 | Room publik/privat, wizard nama + akses, satu room aktif per host, expiry 24 jam bergulir, 404 ramah. |
| 0.9 | 2026-12-07 | Picker video YouTube berbasis thumbnail; host putar langsung, guest request; fallback katalog tanpa API key. |
| 1.0 | 2026-12-07 | Login Google (OAuth 2.0 + state cookie), tautkan akun lewat email, `passwordHash` nullable. |
| 1.1 | 2026-12-07 | Pemilih bahasa subtitle YouTube per-user untuk host dan guest. |
| 1.2 | 2026-12-07 | Token warna dua tema (gelap default, terang), toggle di Pengaturan, halaman login/daftar dua kolom dengan panel brand. |
