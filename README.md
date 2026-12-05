# Blog Cak IP

Blog pribadi Cak IP — catatan, cerita, dan pelajaran dari keseharian. Dibangun dengan **Astro 7** dan **Tailwind CSS 4**, dengan artikel berbasis Markdown.

## Fitur

- Beranda dengan profil singkat, tautan media sosial, dan daftar artikel terbaru.
- Mode gelap/terang yang tersimpan di `localStorage` dan mengikuti preferensi sistem saat pertama dibuka.
- Halaman arsip artikel di `/blog`.
- Halaman artikel yang dirender dari file Markdown dengan tipografi nyaman dibaca, daftar isi otomatis, dan artikel terkait.
- Halaman Tentang dengan perkenalan dan tautan media sosial.
- SEO dasar: judul halaman, deskripsi, canonical, Open Graph, dan Twitter Card.
- Font self-hosted (Fraunces & Inter) melalui Fontsource.
- Responsif dari layar kecil hingga desktop.

## Menjalankan proyek

```bash
npm install
npm run dev
```

Server pengembangan berjalan di <http://localhost:4321>.

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan |
| `npm run build` | Membuat situs statis ke folder `dist/` |
| `npm run preview` | Melihat hasil build secara lokal |
| `npm run astro ...` | Menjalankan perintah CLI Astro |

## Struktur proyek

```text
src/
├─ components/       # Header, footer, kartu artikel, ikon, profil, tombol tema
├─ content/
│  └─ blog/          # Artikel Markdown
├─ layouts/          # Layout utama
├─ pages/
│  ├─ index.astro    # Beranda
│  ├─ about.astro    # Tentang
│  └─ blog/
│     ├─ index.astro # Arsip
│     └─ [slug].astro
├─ styles/global.css # Tailwind, tema warna, tipografi artikel
├─ consts.ts         # Data situs, navigasi, media sosial
└─ content.config.ts # Schema content collection
```

## Menambah artikel

Buat file baru di `src/content/blog/`, misalnya `catatan-baru.md`:

```md
---
title: "Judul Artikel"
description: "Ringkasan singkat artikel."
pubDate: 2026-12-10
author: "Cak IP"
tags: ["Catatan", "Refleksi"]
accent: "clay"
---

Isi artikel...
```

Nama file menjadi URL artikel: `/blog/catatan-baru/`.

Nilai `accent` yang tersedia: `clay` dan `sage`. Untuk menyembunyikan artikel dari daftar dan build, tambahkan `draft: true`.

## Kustomisasi

- **Nama, deskripsi, email, media sosial:** ubah `src/consts.ts`.
- **Warna dan tipografi:** ubah variabel tema di `src/styles/global.css`.
- **Navigasi:** ubah `NAV_LINKS` di `src/consts.ts`.
- **Domain:** sesuaikan `site` di `astro.config.mjs` dan `url` di `src/consts.ts`.

Tautan media sosial saat ini memakai contoh (`@cakip`). Ganti dengan akun asli sebelum dipublikasikan.
