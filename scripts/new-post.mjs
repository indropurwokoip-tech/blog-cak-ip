#!/usr/bin/env node
/**
 * Membuat kerangka artikel manual baru di src/content/blog/umum/.
 *
 * Pemakaian:
 *   npm run new-post -- "Judul Artikel Baru"
 *   npm run new-post
 *   npm run new-post -- "Judul" --slug slug-khusus --tags "Catatan,Refleksi" --accent sage --publish
 *
 * Secara default artikel dibuat dengan draft: true agar tidak ikut build
 * produksi. Draft tetap bisa dibuka di dev server untuk pratinjau.
 * Gunakan --publish jika ingin langsung menjadikannya artikel terbit.
 */

import { access, mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const CONTENT_DIR = path.join(ROOT, 'src', 'content', 'blog');
const OUTPUT_DIR = path.join(CONTENT_DIR, 'umum');

const AUTHOR = 'Cak IP';
const DEFAULT_TAGS = ['Catatan', 'Refleksi', 'Kehidupan'];
const DEFAULT_ACCENT = 'clay';
const VALID_ACCENTS = new Set(['clay', 'sage']);
const PLACEHOLDER_DESCRIPTION =
  'Ringkasan singkat artikel ini. Ganti dengan satu atau dua kalimat yang menggambarkan isi tulisan.';

const USAGE = `
Membuat kerangka artikel manual baru di src/content/blog/umum/.

Cara pakai:
  npm run new-post -- "Judul Artikel Baru"
  npm run new-post
  npm run new-post -- "Judul" --slug judul-khusus --tags "Catatan,Refleksi" --accent sage --publish

Opsi:
  --slug <slug>       Slug/URL khusus (default: dibuat dari judul)
  --tags "a,b,c"      Tag dipisahkan koma (default: ${DEFAULT_TAGS.join(', ')})
  --accent clay|sage  Warna aksen (default: ${DEFAULT_ACCENT})
  --publish           Buat dengan draft: false (langsung ikut build)
  -h, --help          Tampilkan bantuan ini

Contoh:
  npm run new-post -- "Catatan Hujan di Teras"
  npm run new-post -- "Belajar Astro" --tags "Astro,Web Development" --accent sage --publish
`.trim();

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exitCode = 1;
}

function parseArgs(argv) {
  const options = {
    title: '',
    slug: '',
    tags: '',
    accent: '',
    publish: false,
    help: false,
  };
  const titleParts = [];

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '--publish') {
      options.publish = true;
    } else if (arg === '--slug') {
      options.slug = argv[index + 1] ?? '';
      index += 1;
    } else if (arg.startsWith('--slug=')) {
      options.slug = arg.slice('--slug='.length);
    } else if (arg === '--tags') {
      options.tags = argv[index + 1] ?? '';
      index += 1;
    } else if (arg.startsWith('--tags=')) {
      options.tags = arg.slice('--tags='.length);
    } else if (arg === '--accent') {
      options.accent = argv[index + 1] ?? '';
      index += 1;
    } else if (arg.startsWith('--accent=')) {
      options.accent = arg.slice('--accent='.length);
    } else {
      titleParts.push(arg);
    }
  }

  options.title = titleParts.join(' ').trim();
  return options;
}

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/g, '');
}

function parseTags(value) {
  const tags = value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

  return [...new Set(tags)];
}

function todayInJakarta() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function yamlString(value) {
  return JSON.stringify(value);
}

async function listExistingSlugs() {
  const slugs = new Set();

  let entries;
  try {
    entries = await readdir(CONTENT_DIR, {
      recursive: true,
      withFileTypes: true,
    });
  } catch (error) {
    if (error.code === 'ENOENT') return slugs;
    throw error;
  }

  for (const entry of entries) {
    if (entry.isFile() && /\.md$/i.test(entry.name)) {
      slugs.add(entry.name.replace(/\.md$/i, ''));
    }
  }

  return slugs;
}

async function resolveTitle(options) {
  if (options.title) return options;

  if (!process.stdin.isTTY) {
    throw new Error(
      'Judul belum diberikan. Contoh: npm run new-post -- "Judul Artikel"',
    );
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    options.title = (await rl.question('Judul artikel: ')).trim();
  } finally {
    rl.close();
  }

  return options;
}

function buildContent({ title, tags, accent, publish }) {
  return [
    '---',
    `title: ${yamlString(title)}`,
    `description: ${yamlString(PLACEHOLDER_DESCRIPTION)}`,
    `pubDate: ${todayInJakarta()}`,
    `author: ${yamlString(AUTHOR)}`,
    `tags: [${tags.map(yamlString).join(', ')}]`,
    `accent: ${yamlString(accent)}`,
    'autoAccent: true',
    `draft: ${publish ? 'false' : 'true'}`,
    '---',
    '',
    'Tulis paragraf pembuka artikel di sini. Gunakan gaya santai dan personal seperti artikel lainnya.',
    '',
    '## Subjudul pertama',
    '',
    'Isi bagian pertama...',
    '',
    '## Subjudul kedua',
    '',
    'Isi bagian kedua...',
    '',
    '## Penutup',
    '',
    'Tulis paragraf penutup...',
    '',
  ].join('\n');
}

function printSuccess({ relativePath, slug, publish }) {
  const devUrl = `http://localhost:4321/blog/${slug}/`;
  const commitPath = relativePath.replace(/\\/g, '/');

  console.log(`
✓ Artikel baru dibuat
  File  : ${commitPath}
  Draft : ${publish ? 'tidak (langsung terbit)' : 'ya'}
  URL   : ${devUrl}

Langkah berikutnya:
  1. Buka file di atas dan tulis artikelnya.
  2. Jalankan: npm.cmd run dev
  3. Buka ${devUrl} untuk pratinjau.${
    publish
      ? ''
      : '\n  4. Setelah siap, ubah "draft: true" menjadi "draft: false".'
  }
  ${publish ? 4 : 5}. git add ${commitPath}
     git commit -m "Tambah artikel: ${slug}"
     git push
`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    console.log(USAGE);
    return;
  }

  await resolveTitle(options);

  if (!options.title) {
    fail('Judul artikel tidak boleh kosong.');
    return;
  }

  const slug = slugify(options.slug || options.title);
  if (!slug) {
    fail('Slug tidak valid. Gunakan huruf, angka, atau tanda hubung.');
    return;
  }

  const tags = parseTags(options.tags);
  const finalTags = tags.length > 0 ? tags : [...DEFAULT_TAGS];
  const accent = (options.accent || DEFAULT_ACCENT).trim().toLowerCase();

  if (!VALID_ACCENTS.has(accent)) {
    fail(`Accent "${accent}" tidak dikenal. Pilih: clay atau sage.`);
    return;
  }

  const existing = await listExistingSlugs();
  if (existing.has(slug)) {
    fail(
      `Artikel dengan slug "${slug}" sudah ada. Gunakan --slug untuk nama lain.`,
    );
    return;
  }

  const outputFile = path.join(OUTPUT_DIR, `${slug}.md`);

  try {
    await access(outputFile);
    fail(`File ${path.relative(ROOT, outputFile)} sudah ada.`);
    return;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const content = buildContent({
    title: options.title,
    tags: finalTags,
    accent,
    publish: options.publish,
  });

  await mkdir(OUTPUT_DIR, { recursive: true });

  try {
    await writeFile(outputFile, content, {
      encoding: 'utf8',
      flag: 'wx',
    });
  } catch (error) {
    if (error.code === 'EEXIST') {
      fail(`File ${path.relative(ROOT, outputFile)} sudah ada.`);
      return;
    }
    throw error;
  }

  printSuccess({
    relativePath: path.relative(ROOT, outputFile),
    slug,
    publish: options.publish,
  });
}

main().catch((error) => {
  fail(error.message);
});
