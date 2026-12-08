---
title: "Membangun Blog Pertama dengan Astro dan Tailwind CSS"
description: "Catatan langkah demi langkah merakit blog yang cepat, rapi, dan nyaman dibaca — tanpa membuat semuanya rumit."
pubDate: 2026-12-03
author: "Cak IP"
tags: ["Astro", "Tailwind CSS", "Tutorial"]
accent: "sage"
---

Selama beberapa tahun, blog saya berpindah-pindah tempat: dari platform gratis, ke situs dengan terlalu banyak plugin, lalu kembali lagi ke folder yang isinya hanya draft. Kali ini saya ingin sesuatu yang berbeda. Sesuatu yang sederhana, cepat, dan bisa saya rawat sendiri tanpa harus menjadi ahli.

Pilihannya jatuh pada **Astro** dan **Tailwind CSS**. Astro menghasilkan halaman statis yang ringan, sementara Tailwind membuat saya bisa mendesain langsung di dalam komponen tanpa berpindah-pindah file CSS. Kombinasi ini terasa pas untuk blog pribadi yang isinya lebih banyak teks daripada aplikasi.

Artikel ini bukan panduan lengkap. Ini hanya catatan proses, dari folder kosong sampai blog yang bisa dibuka di browser. Siapa tahu ada yang sedang memulai hal serupa.

## Kenapa Astro?

Astro dirancang untuk situs yang sebagian besar isinya adalah konten. Halaman di-render menjadi HTML statis, lalu JavaScript hanya dimuat ketika benar-benar dibutuhkan. Untuk blog, ini berarti:

- Waktu muat yang cepat, bahkan di koneksi yang tidak stabil.
- HTML yang ramah mesin pencari sejak awal.
- Struktur file yang mudah dipahami.
- Markdown sebagai warga kelas satu, bukan tambahan.

Bagi saya, alasan terbesarnya lebih sederhana: Astro tidak memaksa saya memikirkan hal-hal yang belum perlu. Tidak ada state management, tidak ada routing yang rumit, dan tidak ada JavaScript yang berjalan tanpa alasan.

## Menyiapkan proyek

Pastikan Node.js sudah terpasang. Setelah itu, buat proyek baru dari terminal:

```bash
npm create astro@latest blog-cak-ip
cd blog-cak-ip
npm install
npm run dev
```

Astro akan menanyakan beberapa hal. Untuk percobaan pertama, pilih template minimal dan biarkan opsi bawaan lainnya apa adanya. Server pengembangan biasanya berjalan di `http://localhost:4321`.

### Menambahkan Tailwind CSS

Astro menyediakan perintah `astro add tailwind`, tetapi saya lebih suka memasangnya secara manual agar tahu apa yang berubah. Jalankan:

```bash
npm install tailwindcss @tailwindcss/vite @tailwindcss/typography
```

Lalu daftarkan plugin Tailwind di `astro.config.mjs`:

```js
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
  },
});
```

Buat file `src/styles/global.css` dan impor Tailwind di sana:

```css
@import "tailwindcss";
@plugin "@tailwindcss/typography";
```

Jangan lupa mengimpor file tersebut di layout utama. Dengan begitu, semua halaman memakai gaya yang sama.

## Menyimpan artikel sebagai Markdown

Astro memiliki fitur **content collections** untuk mengelola kumpulan konten. Semua artikel saya simpan di `src/content/blog`, lalu didaftarkan lewat file `src/content.config.ts`.

```ts
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { blog };
```

Schema di atas memastikan setiap artikel punya judul, deskripsi, tanggal, dan tag. Kalau ada artikel yang lupa mengisi salah satunya, Astro akan memberi peringatan saat build. Ini terdengar kecil, tetapi sangat membantu ketika jumlah tulisan mulai bertambah.

Setiap artikel kemudian dimulai dengan frontmatter seperti ini:

```markdown
---
title: "Judul yang Jelas dan Spesifik"
description: "Satu atau dua kalimat yang membuat orang ingin membaca."
pubDate: 2026-12-03
tags: ["Catatan", "Web"]
---

Isi artikel dimulai di sini.
```

## Merender artikel

Untuk menampilkan artikel berdasarkan nama file, saya membuat halaman dinamis `src/pages/blog/[slug].astro`. Astro akan membuat satu halaman statis untuk setiap artikel yang ditemukan.

```astro
---
import { getCollection, render } from 'astro:content';
import BaseLayout from '../../layouts/BaseLayout.astro';

export async function getStaticPaths() {
  const posts = await getCollection('blog');
  return posts.map((post) => ({
    params: { slug: post.id },
    props: { post },
  }));
}

const { post } = Astro.props;
const { Content } = await render(post);
---

<BaseLayout title={post.data.title} description={post.data.description}>
  <article class="prose">
    <h1>{post.data.title}</h1>
    <Content />
  </article>
</BaseLayout>
```

Di sinilah keajaiban kecilnya terasa. Saya hanya menulis Markdown, dan Astro mengurus sisanya: HTML, metadata, bahkan penyorotan sintaks untuk blok kode.

## Membuat tampilan nyaman dibaca

Blog boleh terlihat menarik, tetapi tugas utamanya adalah membuat orang betah membaca. Beberapa keputusan yang saya ambil:

| Bagian | Keputusan |
| --- | --- |
| Lebar konten | Sekitar 65–75 karakter per baris agar mata tidak lelah |
| Ukuran teks | Sedikit lebih besar dari teks antarmuka biasa |
| Jarak baris | Longgar, sekitar 1,8 kali ukuran huruf |
| Warna | Kontras cukup, tetapi tidak hitam pekat di atas putih menyilaukan |
| Judul | Font serif untuk memberi kesan tenang dan personal |

Plugin `@tailwindcss/typography` membantu memberikan gaya dasar untuk elemen Markdown. Setelah itu, saya menyesuaikan warna tautan, kutipan, dan blok kode agar sesuai dengan karakter blog.

## Mode gelap yang tidak berkedip

Mode gelap sering terasa sepele sampai kita membukanya dan melihat layar berkedip putih sepersekian detik. Solusinya: tentukan tema sebelum halaman selesai dimuat.

Saya menyimpan pilihan pengguna di `localStorage`, lalu menambahkan class `dark` ke elemen `html` lewat skrip kecil di bagian `<head>`. Tailwind bisa diarahkan memakai class tersebut dengan aturan berikut:

```css
@custom-variant dark (&:where(.dark, .dark *));
```

Dengan begitu, semua utility `dark:` mengikuti class yang sama, dan tombol tema cukup menambah atau menghapus class itu.

> Tips kecil: hormati preferensi sistem pengguna saat mereka belum pernah memilih tema. Setelah mereka menekan tombol, simpan pilihannya agar tidak berubah setiap kali halaman dibuka.

## Struktur folder akhir

Pada akhirnya, struktur proyek saya terlihat seperti ini:

```text
blog-cak-ip/
├─ public/
├─ src/
│  ├─ components/
│  ├─ content/
│  │  └─ blog/
│  │     ├─ menulis-konsisten.md
│  │     └─ membangun-blog-dengan-astro-dan-tailwind.md
│  ├─ layouts/
│  ├─ pages/
│  │  ├─ index.astro
│  │  └─ blog/
│  │     └─ [slug].astro
│  ├─ styles/
│  │  └─ global.css
│  └─ content.config.ts
├─ astro.config.mjs
└─ package.json
```

Tidak banyak. Itu justru yang saya suka. Ketika ingin menulis, saya cukup membuka folder `content/blog`, membuat file Markdown baru, lalu menyimpannya. Ketika ingin mengubah tampilan, saya membuka komponen atau file CSS.

## Belajar sambil membangun

Membangun blog sendiri bukan hanya soal memiliki tempat untuk menulis. Prosesnya mengajarkan saya hal-hal kecil tentang web: bagaimana halaman disusun, bagaimana konten diorganisasi, dan bagaimana keputusan desain memengaruhi kenyamanan membaca.

Kalau kamu baru mulai, saran saya sederhana: jangan menunggu semuanya siap. Buat satu halaman, satu artikel, satu tombol mode gelap. Setelah itu, perbaiki sedikit demi sedikit. Blog yang hidup selalu dimulai dari versi yang belum sempurna.

Selamat membangun. Kalau kamu sampai di tahap ini, berarti kamu sudah selangkah lebih jauh daripada kemarin.
