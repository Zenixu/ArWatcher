# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16 (App Router, React 19), TypeScript strict, Tailwind CSS v4, Prisma + PostgreSQL local, Socket.io, motion, Vitest, Playwright.

## Users

Rani (siswa) dan Dimas (host). Digunakan oleh kelompok belajar, teman, dan keluarga untuk menonton video edukasi atau hiburan bersama secara privat.

## Product Purpose

Aplikasi web nonton bareng privat berkode 6 karakter dengan kontrol playback terpusat oleh host. Menjaga sinkronisasi tanpa drift, memfasilitasi diskusi real-time, dan menyimpan penanda momen penting (Tandai Momen) yang dapat diekspor sebagai catatan belajar (Markdown/JSON).

## Positioning

Satu-satunya pemutar nonton bareng dengan kontrol host-only yang ketat, penanda momen bertimestamp yang tersinkron, dan arsip catatan belajar pasca-sesi tanpa memerlukan ekstensi browser atau layanan cloud pihak ketiga.

## Operating Context

Nonton bersama secara privat di desktop dan browser seluler. Host mengontrol pemutaran dari URL YouTube/MP4/HLS atau film lokal; guest berpartisipasi lewat chat, reaksi, request tonton, dan penanda momen.

## Capabilities and Constraints

- Kode room 6 karakter (tanpa O/0/I/1 ambigu).
- Host mengontrol play, pause, seek; guest mengikuti secara otomatis lewat estimasi NTP clock offset.
- Floating/panel chat, reaksi emoji, penanda momen bertimestamp, antrean tonton, upload film/subtitle lokal session-scoped.
- Mode arsip baca-saja setelah room ditutup.
- Demo lokal tanpa koneksi internet via Docker PostgreSQL & klip demo `/demo/sample.mp4`.

## Brand Commitments

- Nama: ArWatcher
- Visual Direction: Clean dark glassmorphism yang tenang (`design.md`). Video adalah panggung utama.

## Evidence on Hand

- `PRD.md` untuk spesifikasi fungsional dan teknis lengkap.
- `design.md` untuk sistem desain visual kanonik.
- File tata letak FigCraft di `Documents/ArtCraft-Work/figcraft/ArWatcher/`.
- Klip demo lokal `/demo/sample.mp4`.

## Product Principles

1. Video terlebih dahulu — Player selalu menjadi blok terbesar di layar.
2. Satu warna, satu arti — Biru untuk sinkron/koneksi, Amber untuk momen/CTA utama, Hijau untuk terhubung, Merah untuk gangguan/tutup room.
3. Kaca untuk konteks — Glassmorphism pada header, modal, drawer, dan kartu; permukaan player tetap opaque `#02050B`.
4. Status dapat dipindai — Indikator koneksi, peran, dan host-status selalu jelas tanpa memblokir pemutaran.
5. Mobile siap guna — Panel sekunder menggunakan bottom sheet/tab yang mudah dijangkau ibu jari.

## Accessibility & Inclusion

- Target sentuh minimal 44x44px.
- Kontras teks WCAG AA.
- Dukungan `prefers-reduced-motion` dan pengaturan kurangi animasi di aplikasi.
- Aksesibilitas keyboard dan `aria-label` pada tombol bernavigasi ikon.
