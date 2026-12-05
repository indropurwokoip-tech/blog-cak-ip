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
├─ utils/            # Format tanggal, waktu baca, helper base path
├─ consts.ts         # Data situs, navigasi, media sosial
└─ content.config.ts # Schema content collection
```

## Deploy ke GitHub Pages

Situs ini otomatis di-deploy ke GitHub Pages setiap kali ada push ke branch `main`.

- **URL:** <https://indropurwokoip-tech.github.io/blog-cak-ip/>
- **Workflow:** `.github/workflows/deploy.yml`
- **Build:** `npm ci` lalu `npm run build` dengan `BASE_PATH=/blog-cak-ip`

Karena ini *project site* (bukan `username.github.io`), situs dilayani dari sub-path `/blog-cak-ip/`. Semua tautan internal di `src/` memakai helper `withBase()` dari `src/utils/url.ts`, dan konfigurasi `base` di `astro.config.mjs` mengikuti variabel `BASE_PATH`. Di lokal, `BASE_PATH` kosong sehingga dev server tetap di <http://localhost:4321>.

Saat menulis tautan antar-artikel di Markdown, gunakan tautan **relatif** agar tetap benar setelah deploy, misalnya:

```md
[Baca artikel lain](../nama-artikel-lain/)
```

Untuk memakai domain sendiri (misalnya `cakip.dev`), tambahkan custom domain di pengaturan GitHub Pages, lalu set `BASE_PATH=/` dan `SITE_URL=https://domain-anda` saat build.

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
- **Domain:** sesuaikan `site` di `astro.config.mjs`, `BASE_PATH`, dan `url` di `src/consts.ts`.

Tautan media sosial saat ini memakai contoh (`@cakip`). Ganti dengan akun asli sebelum dipublikasikan.
