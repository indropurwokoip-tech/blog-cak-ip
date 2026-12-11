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
| `npm run new-post` | Membuat kerangka artikel manual baru |
| `npm run astro ...` | Menjalankan perintah CLI Astro |

## Struktur proyek

```text
src/
├─ components/       # Header, footer, kartu artikel, ikon, profil, tombol tema
├─ content/
│  └─ blog/          # Artikel Markdown
│     ├─ ai/         # Artikel otomatis perkembangan AI
│     ├─ biografi/   # Artikel otomatis biografi tokoh
│     └─ umum/       # Artikel manual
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

## Deploy ke WordPress (webhook)

Workflow `.github/workflows/deploy-wp.yml` berjalan bersamaan setiap push ke `main`: build situs, mengemas isi `dist/` menjadi `site.zip`, lalu mengirimkannya ke webhook WordPress Anda.

### Cara menjalankan

Workflow **tidak berjalan di dalam WordPress** — ia berjalan di GitHub Actions. WordPress hanya menjadi tujuan pengiriman ZIP.

- **Otomatis:** `git push` ke branch `main`.
- **Manual:** buka repo di GitHub → **Actions** → **Deploy to WordPress** → **Run workflow**.
- **Dari WordPress:** perlu plugin tambahan yang memanggil GitHub API (`workflow_dispatch`). Ini terpisah dari penerima ZIP dan bisa dibuat jika diperlukan.

### Penerima di WordPress

WordPress belum punya endpoint untuk menerima ZIP secara bawaan. Sertakan file `wordpress/blog-deploy-receiver.php` ke server WordPress Anda:

1. Upload file tersebut ke `wp-content/mu-plugins/blog-deploy-receiver.php` (buat folder `mu-plugins` jika belum ada). Plugin langsung aktif tanpa perlu diaktifkan.
2. Tambahkan konstanta berikut di `wp-config.php` sebelum baris `/* That's all, stop editing! */`:

   ```php
   define('BLOG_DEPLOY_TOKEN', 'ganti-dengan-token-acak-minimal-32-karakter');
   define('BLOG_DEPLOY_DIR', ABSPATH . 'catatan'); // folder tujuan
   // define('BLOG_DEPLOY_MAX_BYTES', 104857600); // opsional, default 100 MB
   ```

   Buat token acak, misalnya:

   ```powershell
   -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ })
   ```

3. Pastikan folder tujuan dapat ditulis oleh PHP dan ekstensi **ZipArchive** aktif.
4. Endpoint menjadi:

   ```text
   https://domain-anda.com/wp-json/blog-deploy/v1/upload
   ```

   Jika permalink WordPress masih *Plain*, gunakan:

   ```text
   https://domain-anda.com/?rest_route=/blog-deploy/v1/upload
   ```

Plugin akan memvalidasi token, menolak ZIP dengan path tidak aman, mengekstrak ke folder staging, lalu menukarnya dengan folder aktif. Folder lama disimpan sementara sebagai backup dan dihapus setelah berhasil.

### Konfigurasi GitHub

Konfigurasi di **Settings → Secrets and variables → Actions**:

| Nama | Jenis | Wajib | Keterangan |
| --- | --- | --- | --- |
| `WP_WEBHOOK_URL` | Secret | Ya | URL endpoint penerima, mis. `https://domain-anda.com/wp-json/blog-deploy/v1/upload` |
| `WP_WEBHOOK_TOKEN` | Secret | Ya | Harus sama dengan `BLOG_DEPLOY_TOKEN` |
| `WP_WEBHOOK_FIELD` | Variable | Tidak | Nama field file, default `file` (biarkan kosong untuk plugin ini) |
| `WP_BASE_PATH` | Variable | Tidak | Base path situs statis, mis. `/catatan`; kosong = `/` |
| `WP_SITE_URL` | Variable | Tidak | Origin WordPress, mis. `https://domain-anda.com` |

Contoh untuk situs statis di subfolder `/catatan/`:

```powershell
gh secret set WP_WEBHOOK_URL --body "https://domain-anda.com/wp-json/blog-deploy/v1/upload"
gh secret set WP_WEBHOOK_TOKEN --body "token-yang-sama-dengan-wp-config"
gh variable set WP_BASE_PATH --body "/catatan"
gh variable set WP_SITE_URL --body "https://domain-anda.com"
```

Setelah itu jalankan workflow. Hasilnya dapat diakses di `https://domain-anda.com/catatan/`.

Jika situs statis diletakkan di **subdomain** (mis. `blog.domain-anda.com`) atau di **root domain** tanpa WordPress, set `BLOG_DEPLOY_DIR` ke document root yang sesuai dan kosongkan `WP_BASE_PATH`.

Format request: `POST` dengan `multipart/form-data` berisi:

- `file` (atau `WP_WEBHOOK_FIELD`) → `site.zip`
- `site` → `blog-cak-ip`
- `commit` → SHA commit
- `branch` → `main`

Jika plugin webhook Anda memakai format lain (mis. JSON + base64, atau field bernama `zip`), cukup sesuaikan langkah terakhir di workflow. Selama `WP_WEBHOOK_URL` belum diisi, langkah upload dilewati dengan peringatan dan build tetap berhasil.

> Kedua workflow (`deploy.yml` dan `deploy-wp.yml`) aktif bersamaan. Nonaktifkan salah satunya jika hanya ingin deploy ke satu tujuan.

## Artikel otomatis (Gemini)

Workflow `.github/workflows/auto-post.yml` menulis satu artikel biografi tokoh setiap hari (`0 0 * * *` = 07:00 WIB), lalu commit dan push ke `main`.

- **Daftar tokoh:** `scripts/topics.json` berisi 50 tokoh. Artikel disimpan sebagai `src/content/blog/biografi/biografi-<slug>.md`.
- **Anti-duplikasi:** tokoh dilewati jika file artikelnya sudah ada. Setelah semua tokoh habis, workflow berhenti dengan warning — tambahkan entri baru di `topics.json` untuk melanjutkan.
- **Provider:** Gemini (`gemini-3.5-flash`). Output diminta dalam JSON dan divalidasi sebelum ditulis; frontmatter dibuat oleh skrip, bukan oleh AI.
- **Gaya:** "Cak IP" — orang pertama reflektif, 1.000–1.400 kata.
- **Gerbang kualitas:** `npm run build` dijalankan sebelum commit; artikel tidak di-commit jika schema Astro gagal.

### Secrets yang dibutuhkan

| Nama | Wajib | Keterangan |
| --- | --- | --- |
| `GEMINI_API_KEY` | Ya | API key dari Google AI Studio |
| `AUTO_POST_PAT` | Disarankan | Fine-grained PAT repo ini dengan `Contents: Read and write`, agar push bot memicu deploy GitHub Pages/WordPress |

```powershell
gh secret set GEMINI_API_KEY --body "API_KEY_ANDA"
gh secret set AUTO_POST_PAT --body "github_pat_..."
```

Tanpa `AUTO_POST_PAT`, artikel tetap masuk ke repo tetapi push memakai `GITHUB_TOKEN` yang **tidak memicu workflow deploy**. Deploy baru berjalan pada push berikutnya.

### Menjalankan manual

```powershell
$env:GEMINI_API_KEY = "API_KEY_ANDA"
npm run auto-post                          # tulis artikel berikutnya
$env:DRY_RUN = "1"; npm run auto-post      # cetak saja, tanpa menulis
$env:TOPIC = "soekarno"; npm run auto-post # paksa satu tokoh
node scripts/auto-post.mjs --self-test     # uji validasi tanpa memanggil API
```

Di GitHub: **Actions → Auto-post biography → Run workflow**. Isian `topic` dan `dry_run` opsional (khusus `workflow_dispatch`).

> Artikel dihasilkan murni oleh AI tanpa grounding ke sumber eksternal. Tinjau artikel secara berkala; setiap artikel diakhiri catatan editor.

### Pengingat kedaluwarsa PAT

Workflow `.github/workflows/pat-expiry.yml` berjalan setiap Senin 08:00 WIB untuk memeriksa masa berlaku `AUTO_POST_PAT`. Tanggal kedaluwarsa dibaca dari header `github-authentication-token-expiration` pada respons GitHub API.

- Membuat issue berlabel `pat-reminder` saat masa berlaku tinggal **30 hari atau kurang** (ditandai MENDESAK bila ≤7 hari).
- Memperbarui issue yang sama pada pemeriksaan berikutnya, lalu menutupnya otomatis setelah PAT diperbarui.
- Membuat issue peringatan bila token tidak valid atau dicabut.
- Jika header tanggal tidak tersedia (mis. classic token), isi repository variable `AUTO_POST_PAT_EXPIRES` (format `YYYY-MM-DD`) sebagai cadangan.

Uji manual: **Actions → PAT expiry reminder → Run workflow**.

## Artikel otomatis: Perkembangan AI

Workflow `.github/workflows/auto-ai-news.yml` menulis satu artikel tentang tonggak perkembangan kecerdasan buatan setiap **2 hari** (`0 0 */2 * *` = 07:00 WIB pada tanggal 1, 3, 5, dan seterusnya), lalu commit dan push ke `main`.

> Workflow ini sengaja diberi nama `auto-ai-news.yml`, bukan `auto-post.yml`, karena nama terakhir sudah dipakai pipeline biografi harian. Keduanya berbagi grup concurrency `auto-post` agar tidak saling menimpa saat push.

- **Daftar tonggak:** `scripts/ai-timeline.json` berisi 59 tonggak dari 1943 sampai 2026, disusun kronologis dari yang paling awal (Neuron McCulloch–Pitts) sampai yang terkini (agen AI di perangkat dan tata kelola AI). Artikel disimpan sebagai `src/content/blog/ai/ai-<slug>.md`.
- **Anti-duplikasi:** setiap run memilih tonggak **paling awal yang belum punya artikel**. Karena urutannya tetap dan pemilihan berbasis file `ai-*.md`, topik tidak berulang — slug dan nama topik juga diperiksa unik oleh `--self-test`. Saat sisa topik tinggal 5 atau kurang, workflow memberi peringatan; setelah semua habis, workflow berhenti dengan warning — tambahkan entri baru di akhir `ai-timeline.json` untuk melanjutkan.
- **Provider:** Gemini (`gemini-3.5-flash`). Jika model utama sedang sibuk (HTTP 503/429), skrip otomatis beralih ke `gemini-3.5-flash-lite`. Output diminta dalam JSON dan divalidasi sebelum ditulis; frontmatter dibuat oleh skrip, bukan oleh AI.
- **Gaya:** "Cak IP" — orang pertama reflektif, menjelaskan konteks, dampak, dan pelajaran tiap tonggak dalam 1.100–1.400 kata.
- **Gerbang kualitas:** `npm run build` dijalankan sebelum commit; artikel tidak di-commit jika schema Astro gagal.
- **Secret:** memakai `GEMINI_API_KEY` dan `AUTO_POST_PAT` yang sama dengan pipeline biografi.

### Menjalankan manual

```powershell
$env:GEMINI_API_KEY = "API_KEY_ANDA"
npm run auto-ai-news                              # tulis tonggak berikutnya
$env:DRY_RUN = "1"; npm run auto-ai-news          # cetak saja, tanpa menulis
$env:TOPIC = "transformer"; npm run auto-ai-news  # paksa satu tonggak
node scripts/auto-ai-news.mjs --self-test         # uji validasi tanpa memanggil API
```

Di GitHub: **Actions → Auto-post AI news → Run workflow**. Isian `topic`, `dry_run`, dan `model` opsional (khusus `workflow_dispatch`).

> Sama seperti artikel biografi, artikel AI dihasilkan tanpa grounding ke sumber eksternal. Tinjau secara berkala; setiap artikel diakhiri catatan editor.

## Dashboard tayangan

Halaman `/dashboard` menampilkan ringkasan pembaca: total tayangan, jumlah artikel terbit, artikel paling populer, dan tabel tayangan per artikel. Halaman ini memakai `noindex` dan sengaja tidak dimasukkan ke navigasi utama.

- **Pelacak:** setiap halaman artikel menjalankan `src/utils/views.ts` untuk menambah satu tayangan pada slug artikel di `localStorage` (kunci `cakip-blog-views-v1`).
- **Data lokal:** angka hanya berlaku di browser/perangkat yang sama, bukan analitik server. Mode privat atau perangkat lain akan menunjukkan angka berbeda.
- **Reset:** tombol **Reset data** di dashboard menghapus seluruh data tayangan di browser tersebut setelah konfirmasi.
- **Pengujian:** buka beberapa artikel, lalu buka `/dashboard`; tabel otomatis diurutkan dari tayangan terbanyak.

> Dashboard ini untuk pemantauan lokal. Untuk analitik lintas perangkat, aktifkan layanan analytics pada bagian berikut.

## Analytics pengunjung

Dashboard `/dashboard` hanya menyimpan data di browser pengunjung. Untuk melihat statistik **semua pengunjung** — pengunjung unik, page views, perangkat, negara, dan artikel terpopuler — situs mendukung dua layanan analytics yang aktif otomatis saat token/ID diisi.

Skrip analytics hanya disisipkan saat build jika variabelnya tersedia. Halaman `/dashboard` tidak ikut dilacak. Jika Cloudflare dan Umami sama-sama diisi, Cloudflare yang dipakai.

### Cloudflare Web Analytics (disarankan)

1. Buka <https://dash.cloudflare.com/> → **Web Analytics** → **Add a site**.
2. Isi host situs (mis. `indropurwokoip-tech.github.io`), lalu salin **beacon token**.
3. Simpan sebagai repository variable:

   ```powershell
   gh variable set CF_ANALYTICS_TOKEN --body "TOKEN_BEACON"
   ```

4. Jalankan ulang **Deploy to GitHub Pages** (atau push commit baru) agar skrip ikut ter-build.

### Umami

1. Buat website di <https://cloud.umami.is/>, lalu salin **Website ID**.
2. Simpan sebagai repository variable:

   ```powershell
   gh variable set UMAMI_WEBSITE_ID --body "WEBSITE_ID"
   ```

3. Untuk Umami self-hosted, atur juga URL script:

   ```powershell
   gh variable set UMAMI_SCRIPT_URL --body "https://umami.domain-anda/script.js"
   ```

### Menguji di lokal

Buat file `.env` (tidak di-commit) berisi salah satu variabel, lalu jalankan `npm run dev`:

```dotenv
PUBLIC_CF_ANALYTICS_TOKEN=token_anda
# atau
PUBLIC_UMAMI_WEBSITE_ID=website_id_anda
```

> Token Cloudflare dan Website ID Umami bukan rahasia karena memang tampil di HTML publik. Jangan menaruh kredensial analytics yang bersifat rahasia di repository variable.

## Menambah artikel

### Cara cepat dengan `npm run new-post`

```powershell
npm run new-post -- "Judul Artikel Baru"
```

Perintah ini membuat file `src/content/blog/umum/<slug>.md` lengkap dengan frontmatter dan kerangka isi. Tanpa argumen, perintah akan menanyakan judul secara interaktif.

```powershell
npm run new-post -- "Belajar Astro" --slug belajar-astro --tags "Astro,Web Development" --accent sage --publish
```

| Opsi | Fungsi |
| --- | --- |
| `--slug <slug>` | Menentukan slug/URL manual |
| `--tags "a,b,c"` | Mengisi tag (default: `Catatan, Refleksi, Kehidupan`) |
| `--accent clay\|sage` | Nilai cadangan bila `autoAccent` dimatikan |
| `--publish` | Membuat artikel dengan `draft: false` |

Secara default artikel dibuat sebagai **draft** (`draft: true`), jadi tidak ikut build produksi. Draft tetap bisa dipratinjau lewat URL langsung saat `npm run dev`, mis. `http://localhost:4321/blog/<slug>/`. Setelah selesai, ubah menjadi `draft: false` atau buat ulang dengan `--publish`.

### Membuat manual

Buat file baru di `src/content/blog/umum/`, misalnya `catatan-baru.md`:

```md
---
title: "Judul Artikel"
description: "Ringkasan singkat artikel."
pubDate: 2026-12-10
author: "Cak IP"
tags: ["Catatan", "Refleksi"]
accent: "clay"
autoAccent: true
---

Isi artikel...
```

Nama file menjadi URL artikel: `/blog/catatan-baru/`. Subfolder hanya untuk pengelompokan, jadi nama folder tidak ikut masuk ke URL.

Nilai `accent` yang tersedia: `clay` dan `sage`. Untuk menyembunyikan artikel dari daftar dan build produksi, tambahkan `draft: true`. Draft tetap bisa dibuka lewat URL langsung saat dev server berjalan.

### Warna artikel otomatis

Artikel baru **tidak perlu diwarnai manual**. Semua artikel yang punya `autoAccent: true` diberi warna saat build berdasarkan nomor publikasinya:

- Nomor dihitung **global** dari seluruh artikel terbit, diurutkan dari `pubDate` paling lama. Artikel pertama = nomor 1.
- **Nomor ganjil → `clay`, nomor genap → `sage`.**
- Nomor yang sama juga tampil di pojok kartu artikel pada beranda dan arsip, jadi artikel paling lama bernomor `01` dan yang terbaru bernomor terbesar.
- Artikel tanpa `autoAccent` tetap memakai nilai `accent` di frontmatter, sehingga artikel lama tidak berubah.

`npm run new-post` dan kedua pipeline otomatis (biografi & AI) sudah menambahkan `autoAccent: true`, jadi pewarnaan berjalan sendiri. Untuk mengunci warna tertentu pada satu artikel, set `autoAccent: false` lalu isi `accent` sesuai keinginan.

> Karena penomoran mengikuti urutan publikasi, menambahkan artikel dengan `pubDate` mundur dapat menggeser nomor artikel baru. Artikel lama yang tidak memakai `autoAccent` tidak terpengaruh.

## Kustomisasi

- **Nama, deskripsi, email, media sosial:** ubah `src/consts.ts`.
- **Warna dan tipografi:** ubah variabel tema di `src/styles/global.css`.
- **Navigasi:** ubah `NAV_LINKS` di `src/consts.ts`.
- **Domain:** sesuaikan `site` di `astro.config.mjs`, `BASE_PATH`, dan `url` di `src/consts.ts`.

Tautan media sosial dan email sudah diisi dengan akun asli. Perbarui di `src/consts.ts` jika berubah.
