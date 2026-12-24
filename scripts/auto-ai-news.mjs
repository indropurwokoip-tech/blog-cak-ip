#!/usr/bin/env node
/**
 * Auto-post artikel "Perkembangan AI" untuk Blog Cak IP.
 *
 * Memilih satu tonggak dari scripts/ai-timeline.json secara kronologis
 * (dari yang paling awal), melewati tonggak yang sudah punya artikel,
 * meminta artikel ke Gemini API, memvalidasi hasilnya, lalu menulis
 * src/content/blog/ai/ai-<slug>.md beserta frontmatter yang sesuai schema
 * content collection Astro.
 *
 * Karena pemilihan selalu berurutan dan berbasis file yang sudah ada,
 * topik tidak akan berulang selama daftar timeline belum habis.
 *
 * Variabel lingkungan:
 *   GEMINI_API_KEY   (wajib)  API key Google AI Studio
 *   AI_MODEL         (opsional) default gemini-3.5-flash
 *   TOPIC            (opsional) slug tonggak untuk memaksa satu topik
 *   DRY_RUN=1        (opsional) cetak artikel tanpa menulis file
 *   BLOG_OUTPUT_DIR  (opsional) folder keluaran, untuk pengujian
 *
 * Pemakaian:
 *   node scripts/auto-ai-news.mjs
 *   node scripts/auto-ai-news.mjs --self-test
 */

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_BLOG_DIR = path.join(ROOT, 'src', 'content', 'blog', 'ai');
const BLOG_DIR = process.env.BLOG_OUTPUT_DIR
  ? path.resolve(ROOT, process.env.BLOG_OUTPUT_DIR)
  : DEFAULT_BLOG_DIR;
const TIMELINE_FILE = path.join(SCRIPT_DIR, 'ai-timeline.json');

const AUTHOR = 'Cak IP';
const FILE_PREFIX = 'ai-';
const AI_NOTE =
  '_Catatan: artikel ini disusun dengan bantuan AI. Koreksi fakta sangat diterima._';
const DEFAULT_MODEL = 'gemini-3.5-flash';
const API_BASE = (
  process.env.GEMINI_API_BASE ||
  'https://generativelanguage.googleapis.com/v1beta/models'
).replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 240_000;
const MAX_OUTPUT_TOKENS = 16_384;
// Retry jaringan: 5 percobaan dengan backoff eksponensial (10 dtk -> 2 mnt),
// menghormati header Retry-After bila dikirim Google (dibatasi RETRY_MAX_MS).
const NETWORK_ATTEMPTS = Number(process.env.NETWORK_ATTEMPTS || 5);
const MAX_ATTEMPTS = 3;
const RETRY_BASE_MS = 10_000;
const RETRY_MAX_MS = 120_000;
const MIN_WORDS = 950;
const MAX_WORDS = 1_700;
const TARGET_HEADINGS = 5;
const VALID_ACCENTS = new Set(['clay', 'sage']);
const FORBIDDEN_PHRASES = [
  'sebagai ai',
  'as an ai',
  'sebagai model bahasa',
  'as a language model',
  'saya adalah model bahasa',
  'i am a language model',
  'saya hanyalah model bahasa',
];

const SYSTEM_PROMPT = `Anda adalah penulis kolom teknologi untuk "Blog Cak IP", blog pribadi berbahasa Indonesia.
Gaya tulisan: orang pertama, reflektif, hangat, dan tidak menggurui. Anda menulis seperti seseorang yang baru mempelajari satu tonggak sejarah kecerdasan buatan lalu merenungkannya bersama pembaca.
Anda selalu mematuhi format keluaran JSON yang diminta dan tidak pernah menyebut diri sebagai AI atau model bahasa.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    description: { type: 'STRING' },
    body: { type: 'STRING' },
    tags: { type: 'ARRAY', items: { type: 'STRING' } },
    accent: { type: 'STRING', enum: ['clay', 'sage'] },
  },
  required: ['title', 'description', 'body', 'tags', 'accent'],
};

class ValidationError extends Error {}

const isCI = process.env.GITHUB_ACTIONS === 'true';

function annotate(level, message) {
  const singleLine = String(message).replace(/\s+/g, ' ').trim();
  if (isCI) {
    console.log(`::${level}::${singleLine}`);
  } else if (level === 'error') {
    console.error(message);
  } else {
    console.warn(message);
  }
}

async function appendSummary(markdown) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) return;
  try {
    await writeFile(file, `${markdown}\n`, { encoding: 'utf8', flag: 'a' });
  } catch {
    // Ringkasan bersifat opsional; jangan gagalkan proses karenanya.
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Daftar model yang dicoba berurutan: model utama lalu cadangan dari env.
function modelCandidates() {
  const primary = (process.env.AI_MODEL || DEFAULT_MODEL).trim();
  const extra = (process.env.AI_MODEL_FALLBACKS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set([primary, ...extra].filter(Boolean))];
}

function countWords(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

function normalizeTitle(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function todayInJakarta() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function buildFrontmatter({ title, description, pubDate, tags, accent }) {
  return [
    '---',
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(description)}`,
    `pubDate: ${pubDate}`,
    `author: ${JSON.stringify(AUTHOR)}`,
    `tags: ${JSON.stringify(tags)}`,
    `accent: ${JSON.stringify(accent)}`,
    // Warna dihitung ulang saat build: nomor ganjil = clay, genap = sage.
    'autoAccent: true',
    '---',
  ].join('\n');
}

function parseTitle(text) {
  const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatter) return null;

  const line = frontmatter[1].match(/^title:\s*(.+)$/m);
  if (!line) return null;

  let value = line[1].trim();
  if (value.startsWith('"') && value.endsWith('"')) {
    try {
      value = JSON.parse(value);
    } catch {
      value = value.slice(1, -1);
    }
  } else if (value.startsWith("'") && value.endsWith("'")) {
    value = value.slice(1, -1);
  }

  return value;
}

function validateArticle(raw, { topic, existingTitles = new Set() }) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ValidationError('Output AI bukan objek JSON.');
  }

  const title = String(raw.title ?? '')
    .replace(/\s+/g, ' ')
    .trim();

  if (title.length < 20 || title.length > 120) {
    throw new ValidationError(
      `title harus 20-120 karakter (sekarang ${title.length}).`,
    );
  }
  if (existingTitles.has(normalizeTitle(title))) {
    throw new ValidationError('title sudah dipakai artikel lain.');
  }

  const description = String(raw.description ?? '')
    .replace(/\s+/g, ' ')
    .trim();

  if (description.length < 80 || description.length > 160) {
    throw new ValidationError(
      `description harus 80-160 karakter (sekarang ${description.length}).`,
    );
  }

  let body = String(raw.body ?? '')
    .replace(/\r\n/g, '\n')
    .trim();

  if (body.startsWith('---')) {
    const closing = body.indexOf('\n---', 3);
    if (closing !== -1) body = body.slice(closing + 4).trim();
  }
  if (body.includes(AI_NOTE)) {
    body = body.split(AI_NOTE).join('').trim();
  }

  if (!body) throw new ValidationError('body kosong.');

  if (/^#\s+/m.test(body)) {
    throw new ValidationError('body tidak boleh memakai heading level satu (#).');
  }
  if (/```/.test(body)) {
    throw new ValidationError('body tidak boleh memuat blok kode.');
  }
  if (/<\/?[a-z][^>]*>/i.test(body)) {
    throw new ValidationError('body tidak boleh memuat HTML mentah.');
  }
  if (/!\[[^\]]*\]\([^)]*\)/.test(body)) {
    throw new ValidationError('body tidak boleh memuat gambar Markdown.');
  }
  if (/\[[^\]]+\]\([^)]+\)/i.test(body) || /https?:\/\//i.test(body)) {
    throw new ValidationError('body tidak boleh memuat URL atau tautan.');
  }
  if (/^\s*\|.*\|\s*$/m.test(body)) {
    throw new ValidationError('body tidak boleh memuat tabel Markdown.');
  }
  if (/^##\s+(sumber|referensi|daftar pustaka)\b/im.test(body)) {
    throw new ValidationError(
      'body tidak boleh memuat bagian "Sumber", "Referensi", atau "Daftar Pustaka".',
    );
  }

  const lower = body.toLowerCase();
  for (const phrase of FORBIDDEN_PHRASES) {
    if (lower.includes(phrase)) {
      throw new ValidationError(`body memuat frasa terlarang: "${phrase}".`);
    }
  }

  const headings = (body.match(/^##\s+\S.*$/gm) || []).length;
  if (headings !== TARGET_HEADINGS) {
    throw new ValidationError(
      `body harus punya tepat ${TARGET_HEADINGS} subjudul "##" (sekarang ${headings}).`,
    );
  }

  const words = countWords(body);
  if (words < MIN_WORDS) {
    throw new ValidationError(
      `body terlalu pendek: ${words} kata, minimal ${MIN_WORDS}.`,
    );
  }
  if (words > MAX_WORDS) {
    throw new ValidationError(
      `body terlalu panjang: ${words} kata, maksimal ${MAX_WORDS}.`,
    );
  }

  let tags = Array.isArray(raw.tags)
    ? raw.tags.map((tag) => String(tag).trim()).filter(Boolean)
    : [];
  tags = [...new Set(tags)];

  const tagsValid =
    tags.length >= 3 &&
    tags.length <= 5 &&
    tags.every((tag) => tag.length <= 30 && !/[<>{}[\]"`]/.test(tag));

  if (!tagsValid) tags = [...topic.tags];

  const accent = VALID_ACCENTS.has(topic.accent) ? topic.accent : 'clay';

  return {
    title,
    description,
    body: `${body}\n\n${AI_NOTE}`,
    tags,
    accent,
  };
}

function buildPrompt(topic) {
  return `Tulis satu artikel untuk blog "Blog Cak IP" dalam Bahasa Indonesia tentang perkembangan kecerdasan buatan.

Tonggak: ${topic.name}
Tahun: ${topic.year}
Sudut bahasan: ${topic.focus}

Artikel ini bagian dari seri kronologis "Perkembangan AI" yang dibahas berurutan dari tonggak paling awal. Sebutkan konteks tonggak sebelumnya atau sesudahnya hanya bila Anda yakin, dan jangan membahas tonggak lain terlalu dalam.

Struktur wajib (ikuti urutan ini):
1. Pembuka: 2 paragraf pengamatan atau cerita pendek yang mengantar ke tonggak ini.
2. Lima bagian dengan subjudul Markdown level dua (##). Setiap bagian berisi 2 paragraf. Gunakan tepat 5 subjudul.
3. Penutup: 1 paragraf refleksi singkat.

Ketentuan:
- Total 1.100-1.400 kata. Jangan berhenti sebelum mencapai 1.100 kata.
- Jelaskan apa yang terjadi, mengapa penting saat itu, dampaknya, dan pelajarannya bagi kita hari ini.
- Bahasa populer untuk pembaca umum, bukan makalah akademik.
- Jangan mengarang kutipan langsung, angka statistik, tanggal, atau nama peneliti yang tidak Anda yakini. Bila ragu, tulis secara umum.
- Jangan memakai heading level satu (#), HTML, blok kode, tabel, tautan, atau URL.
- Jangan menyebut diri sebagai AI atau model bahasa.
- Jangan menulis bagian "Sumber", "Referensi", atau "Daftar Pustaka".
- Gaya "Cak IP": orang pertama, reflektif, hangat, tidak menggurui.

Kembalikan JSON dengan field:
- title: judul artikel, 20-120 karakter
- description: ringkasan 80-160 karakter
- body: Markdown lengkap sesuai struktur di atas, tanpa frontmatter
- tags: 3-5 tag singkat
- accent: "clay" atau "sage"`;
}

function buildRepairHint(message) {
  return `${message} Perbaiki seluruh persyaratan sekaligus: body 1.100-1.400 kata, tepat 5 subjudul "##", tanpa HTML/blok kode/tautan/tabel, title 20-120 karakter, description 80-160 karakter.`;
}

function buildPayload(topic, hint) {
  const prompt = buildPrompt(topic);
  const text = hint
    ? `${prompt}\n\nPerbaikan dari percobaan sebelumnya: ${hint}`
    : prompt;

  return {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text }] }],
    generationConfig: {
      temperature: 0.85,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
    },
  };
}

async function once(url, init) {
  let response;

  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (
      error?.name === 'TimeoutError' ||
      error?.name === 'AbortError' ||
      error instanceof TypeError
    ) {
      error.retryable = true;
    }
    throw error;
  }

  if (response.status === 429 || response.status >= 500) {
    const text = await response.text().catch(() => '');
    const error = new Error(
      `Gemini HTTP ${response.status}: ${text.slice(0, 300).trim()}`,
    );
    error.retryable = true;

    // Hormati Retry-After (detik atau tanggal HTTP) bila tersedia.
    const header = response.headers.get('retry-after');
    if (header) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds >= 0) {
        error.retryAfterMs = seconds * 1000;
      } else {
        const dateMs = Date.parse(header);
        if (!Number.isNaN(dateMs)) {
          error.retryAfterMs = Math.max(0, dateMs - Date.now());
        }
      }
    }

    throw error;
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      `Gemini HTTP ${response.status}: ${text.slice(0, 500).trim()}`,
    );
  }

  return response.json();
}

async function requestWithRetry(url, init) {
  let lastError;

  for (let attempt = 1; attempt <= NETWORK_ATTEMPTS; attempt += 1) {
    try {
      const startedAt = Date.now();
      const data = await once(url, init);
      console.log(
        `Respons Gemini diterima dalam ${((Date.now() - startedAt) / 1000).toFixed(1)} detik.`,
      );
      return data;
    } catch (error) {
      lastError = error;
      if (!error.retryable || attempt === NETWORK_ATTEMPTS) throw error;

      const backoffMs = Math.min(
        RETRY_MAX_MS,
        RETRY_BASE_MS * 2 ** (attempt - 1),
      );
      const hintedMs = Math.min(
        RETRY_MAX_MS,
        Number(error.retryAfterMs) || 0,
      );
      const delayMs = Math.max(backoffMs, hintedMs);
      console.warn(
        `Permintaan gagal (${error.message}). Mencoba lagi dalam ${Math.round(delayMs / 1000)} detik (percobaan ${attempt + 1}/${NETWORK_ATTEMPTS})...`,
      );
      await sleep(delayMs);
    }
  }

  throw lastError;
}

function extractText(data) {
  const blocked = data?.promptFeedback?.blockReason;
  if (blocked) {
    throw new Error(`Gemini memblokir permintaan: ${blocked}.`);
  }

  const candidate = data?.candidates?.[0];
  if (!candidate) {
    throw new Error('Gemini tidak mengembalikan kandidat.');
  }

  const finish = candidate.finishReason || 'STOP';
  if (finish === 'MAX_TOKENS') {
    throw new Error(
      'Output Gemini terpotong (MAX_TOKENS). Naikkan MAX_OUTPUT_TOKENS atau perkecil permintaan.',
    );
  }
  if (finish !== 'STOP') {
    throw new Error(`Gemini berhenti dengan alasan ${finish}.`);
  }

  const text = (candidate.content?.parts || [])
    .filter((part) => typeof part?.text === 'string')
    .map((part) => part.text)
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini mengembalikan teks kosong.');
  }

  return text;
}

function parseJsonObject(text) {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');

  if (start === -1 || end <= start) {
    throw new ValidationError('Respons AI tidak mengandung objek JSON.');
  }

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new ValidationError('Respons AI bukan JSON yang valid.');
  }
}

async function generateArticle({ topic, apiKey, model, existingTitles }) {
  const url = `${API_BASE}/${encodeURIComponent(model)}:generateContent`;
  let hint = '';
  let lastMessage = '';

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      if (attempt > 1) {
        console.log(`Percobaan generate ${attempt}/${MAX_ATTEMPTS}...`);
      }

      const data = await requestWithRetry(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(buildPayload(topic, hint)),
      });

      const parsed = parseJsonObject(extractText(data));
      return validateArticle(parsed, { topic, existingTitles });
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;

      hint = buildRepairHint(error.message);
      lastMessage = error.message;
      annotate(
        'warning',
        `Output AI belum valid (percobaan ${attempt}/${MAX_ATTEMPTS}): ${error.message}`,
      );
    }
  }

  throw new Error(
    `Gagal menghasilkan artikel valid setelah ${MAX_ATTEMPTS} percobaan. Terakhir: ${lastMessage}`,
  );
}

async function loadTimeline() {
  const raw = await readFile(TIMELINE_FILE, 'utf8');
  const topics = JSON.parse(raw);

  if (!Array.isArray(topics) || topics.length === 0) {
    throw new Error('scripts/ai-timeline.json harus berisi array yang tidak kosong.');
  }

  const seen = new Set();
  let previousYear = -Infinity;

  topics.forEach((topic, index) => {
    const where = `scripts/ai-timeline.json[${index}]`;

    if (!topic || typeof topic !== 'object') {
      throw new Error(`${where} bukan objek.`);
    }

    for (const key of ['slug', 'name', 'focus']) {
      if (typeof topic[key] !== 'string' || !topic[key].trim()) {
        throw new Error(`${where}.${key} wajib berupa teks.`);
      }
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topic.slug)) {
      throw new Error(`${where}.slug tidak valid: ${topic.slug}`);
    }
    if (seen.has(topic.slug)) {
      throw new Error(`Slug duplikat di ai-timeline.json: ${topic.slug}`);
    }
    seen.add(topic.slug);

    const year = Number(topic.year);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      throw new Error(`${where}.year harus tahun yang masuk akal.`);
    }
    if (year < previousYear) {
      throw new Error(
        `${where}.year (${year}) lebih awal dari entri sebelumnya (${previousYear}). Susun timeline secara kronologis.`,
      );
    }
    previousYear = year;

    if (
      !Array.isArray(topic.tags) ||
      topic.tags.length < 3 ||
      topic.tags.length > 5 ||
      topic.tags.some((tag) => typeof tag !== 'string' || !tag.trim())
    ) {
      throw new Error(`${where}.tags harus berisi 3-5 teks.`);
    }

    if (!VALID_ACCENTS.has(topic.accent)) {
      throw new Error(`${where}.accent harus "clay" atau "sage".`);
    }
  });

  return topics.map((topic) => ({ ...topic, year: Number(topic.year) }));
}

async function listArticleFiles() {
  let entries;

  try {
    entries = await readdir(BLOG_DIR, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }

  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => {
      const match = entry.name.match(/^ai-(.+)\.md$/);
      return {
        name: entry.name,
        slug: match ? match[1] : null,
        file: path.join(BLOG_DIR, entry.name),
      };
    });
}

async function loadExistingTitles(files) {
  const titles = new Set();

  for (const file of files) {
    const text = await readFile(file.file, 'utf8');
    const title = parseTitle(text);
    if (title) titles.add(normalizeTitle(title));
  }

  return titles;
}

function findTopic(topics, query) {
  const normalized = normalizeTitle(query);
  const topic = topics.find(
    (item) =>
      item.slug === query.toLowerCase().trim() ||
      normalizeTitle(item.name) === normalized,
  );

  if (!topic) {
    throw new Error(
      `Tonggak "${query}" tidak ada di scripts/ai-timeline.json. Pilihan slug: ${topics
        .map((item) => item.slug)
        .join(', ')}`,
    );
  }

  return topic;
}

async function main() {
  if (process.argv.includes('--self-test')) {
    await runSelfTest();
    return;
  }

  const topics = await loadTimeline();
  const files = await listArticleFiles();
  const existingSlugs = new Set(
    files.filter((file) => file.slug).map((file) => file.slug),
  );
  const existingTitles = await loadExistingTitles(files);

  const forced = (process.env.TOPIC || '').trim();
  let topic;

  if (forced) {
    topic = findTopic(topics, forced);
    if (existingSlugs.has(topic.slug)) {
      throw new Error(
        `Artikel untuk "${topic.name}" sudah ada (ai-${topic.slug}.md). Hapus file itu dulu atau pilih TOPIC lain.`,
      );
    }
  } else {
    topic = topics.find((item) => !existingSlugs.has(item.slug));
  }

  if (!topic) {
    annotate(
      'warning',
      `Semua ${topics.length} tonggak di scripts/ai-timeline.json sudah punya artikel. Tambahkan tonggak baru untuk melanjutkan.`,
    );
    await appendSummary(
      `## Auto-post AI\n\n- Status: **dilewati**\n- Alasan: semua ${topics.length} tonggak sudah punya artikel.\n`,
    );
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum diatur. Tambahkan sebagai secret repository.',
    );
  }

  const models = modelCandidates();
  const dryRun = process.env.DRY_RUN === '1';

  console.log(`Model: ${models.join(' -> ')}`);
  console.log(`Tonggak: ${topic.name} (${topic.year}) - ${topic.focus}`);

  let article;
  let lastError;
  for (const model of models) {
    try {
      article = await generateArticle({
        topic,
        apiKey,
        model,
        existingTitles,
      });
      if (model !== models[0]) {
        annotate('warning', `Artikel berhasil dibuat dengan model cadangan ${model}.`);
      }
      break;
    } catch (error) {
      lastError = error;
      annotate(
        'warning',
        `Model ${model} gagal: ${error.message}. Mencoba model berikutnya...`,
      );
    }
  }

  if (!article) {
    throw lastError || new Error('Semua model Gemini gagal.');
  }

  const pubDate = todayInJakarta();
  const content = `${buildFrontmatter({
    title: article.title,
    description: article.description,
    pubDate,
    tags: article.tags,
    accent: article.accent,
  })}\n\n${article.body}\n`;
  const relativePath = path.posix.join(
    'src',
    'content',
    'blog',
    'ai',
    `${FILE_PREFIX}${topic.slug}.md`,
  );

  if (dryRun) {
    console.log('\n=== DRY RUN: artikel tidak ditulis ===\n');
    console.log(content);
    await appendSummary(
      `## Auto-post AI (dry run)\n\n- Tonggak: **${topic.name}** (${topic.year})\n- Judul: ${article.title}\n- Kata: ${countWords(article.body)}\n`,
    );
    return;
  }

  await mkdir(BLOG_DIR, { recursive: true });

  const outputFile =
    BLOG_DIR === DEFAULT_BLOG_DIR
      ? path.join(ROOT, relativePath)
      : path.join(BLOG_DIR, `${FILE_PREFIX}${topic.slug}.md`);

  try {
    await writeFile(outputFile, content, {
      encoding: 'utf8',
      flag: 'wx',
    });
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error(`File ${relativePath} sudah ada.`);
    }
    throw error;
  }

  console.log(`\nArtikel ditulis ke ${relativePath}`);
  console.log(`Judul: ${article.title}`);
  console.log(`Panjang: ${countWords(article.body)} kata`);

  const remaining = topics.length - existingSlugs.size - 1;
  if (remaining <= 5) {
    annotate(
      'warning',
      `Tinggal ${remaining} tonggak. Tambahkan tonggak baru di akhir scripts/ai-timeline.json agar pipeline tidak kehabisan topik.`,
    );
  }

  await appendSummary(
    `## Auto-post AI\n\n- Tonggak: **${topic.name}** (${topic.year})\n- Judul: ${article.title}\n- File: \`${relativePath}\`\n- Kata: ${countWords(article.body)}\n- Sisa tonggak: ${remaining}\n`,
  );
}

function buildFixtureBody() {
  const paragraph =
    'Saya belajar bahwa setiap lompatan teknologi jarang lahir sekaligus, melainkan dari rangkaian percobaan kecil yang saling menumpuk. Ada masa ketika gagasan itu dianggap mustahil, lalu perlahan berubah menjadi kebiasaan, dan akhirnya menjadi bagian dari cara kita bekerja.';

  return [
    '## Latar yang belum selesai',
    paragraph.repeat(7),
    '## Gagasan yang menabrak dinding',
    paragraph.repeat(7),
    '## Titik ketika arah berubah',
    paragraph.repeat(7),
    '## Bekas yang tertinggal',
    paragraph.repeat(7),
    '## Pelajaran untuk hari ini',
    paragraph.repeat(7),
  ].join('\n\n');
}

async function runSelfTest() {
  const results = [];
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const check = (name, fn) => {
    try {
      fn();
      results.push({ name, ok: true });
    } catch (error) {
      results.push({ name, ok: false, error: error.message });
    }
  };

  const topic = {
    slug: 'tonggak-uji',
    name: 'Tonggak Uji',
    year: 2000,
    focus: 'Menguji validasi',
    tags: ['Kecerdasan Buatan', 'Sejarah AI', 'Ujian'],
    accent: 'sage',
  };
  const title = 'Tonggak Uji dan Pelajaran yang Tertinggal dari Masa Itu';
  const description =
    'Renungan tentang sebuah tonggak uji dalam sejarah kecerdasan buatan, pilihan-pilihan sulitnya, dan pelajaran yang bisa kita bawa pulang.';
  const body = buildFixtureBody();
  const base = () => ({
    title,
    description,
    body,
    tags: ['Kecerdasan Buatan', 'Sejarah AI', 'Ujian'],
    accent: 'sage',
  });

  check('menerima artikel valid', () => {
    const article = validateArticle(
      { ...base(), tags: ['Kecerdasan Buatan', 'Sejarah AI'], accent: 'clay' },
      { topic },
    );
    assert(article.accent === 'sage', 'accent harus mengikuti topik');
    assert(
      article.tags.length === 3,
      'tag tidak valid harus fallback ke tag topik',
    );
    assert(article.body.endsWith(AI_NOTE), 'catatan AI harus ditambahkan');
  });

  check('frontmatter dapat dibaca ulang', () => {
    const frontmatter = buildFrontmatter({
      title,
      description,
      pubDate: '2026-12-08',
      tags: topic.tags,
      accent: topic.accent,
    });
    assert(
      frontmatter.startsWith('---\n') && frontmatter.endsWith('\n---'),
      'format frontmatter tidak sesuai',
    );
    assert(
      parseTitle(`${frontmatter}\n\nisi`) === title,
      'judul tidak kembali sama setelah frontmatter dibuat',
    );
  });

  check('tanggal Jakarta berformat YYYY-MM-DD', () => {
    assert(
      /^\d{4}-\d{2}-\d{2}$/.test(todayInJakarta()),
      'format tanggal salah',
    );
  });

  const rejects = (name, mutate, expected) => {
    check(name, () => {
      const sample = base();
      mutate(sample);
      let error;
      try {
        validateArticle(sample, { topic });
      } catch (caught) {
        error = caught;
      }
      assert(error instanceof ValidationError, 'artikel seharusnya ditolak');
      if (expected) {
        assert(
          error.message.includes(expected),
          `pesan tidak memuat "${expected}": ${error.message}`,
        );
      }
    });
  };

  rejects(
    'menolak description pendek',
    (sample) => {
      sample.description = 'Terlalu singkat.';
    },
    'description',
  );
  rejects(
    'menolak HTML',
    (sample) => {
      sample.body += '\n\n<div>html</div>';
    },
    'HTML',
  );
  rejects(
    'menolak blok kode',
    (sample) => {
      sample.body += '\n\n```js\nalert(1)\n```';
    },
    'kode',
  );
  rejects(
    'menolak tautan',
    (sample) => {
      sample.body += '\n\nBaca [sumber](https://example.com).';
    },
    'tautan',
  );
  rejects(
    'menolak frasa AI',
    (sample) => {
      sample.body += '\n\nSebagai AI, saya tidak memiliki pengalaman.';
    },
    'terlarang',
  );
  rejects(
    'menolak bagian Sumber',
    (sample) => {
      sample.body += '\n\n## Sumber\n\nBuku tebal.';
    },
    'Sumber',
  );
  rejects(
    'menolak jumlah subjudul yang salah',
    (sample) => {
      sample.body = '## Satu\n\nTerlalu pendek.';
    },
    'subjudul',
  );
  rejects(
    'menolak body kurang dari 950 kata',
    (sample) => {
      sample.body = [
        '## Satu',
        'Kalimat pendek.',
        '## Dua',
        'Kalimat pendek.',
        '## Tiga',
        'Kalimat pendek.',
        '## Empat',
        'Kalimat pendek.',
        '## Lima',
        'Kalimat pendek.',
      ].join('\n\n');
    },
    'pendek',
  );
  rejects(
    'menolak H1',
    (sample) => {
      sample.body = `# Judul\n\n${sample.body}`;
    },
    'level satu',
  );
  rejects(
    'menolak tabel',
    (sample) => {
      sample.body += '\n\n| Tahun | Peristiwa |\n| --- | --- |\n| 2000 | Uji |';
    },
    'tabel',
  );

  check('menolak judul duplikat', () => {
    let error;
    try {
      validateArticle(base(), {
        topic,
        existingTitles: new Set([normalizeTitle(title)]),
      });
    } catch (caught) {
      error = caught;
    }
    assert(
      error instanceof ValidationError &&
        error.message.includes('sudah dipakai'),
      'judul duplikat seharusnya ditolak',
    );
  });

  const timeline = await loadTimeline();
  check('timeline berisi minimal 50 tonggak unik', () => {
    assert(
      timeline.length >= 50,
      `jumlah tonggak ${timeline.length}, minimal 50`,
    );
    assert(
      new Set(timeline.map((item) => item.slug)).size === timeline.length,
      'slug duplikat',
    );
    assert(
      new Set(
        timeline.map((item) =>
          normalizeTitle(item.name),
        ),
      ).size === timeline.length,
      'nama topik duplikat',
    );
  });
  check('timeline mencakup awal hingga terkini', () => {
    assert(
      timeline[0].year <= 1950,
      `tonggak paling awal ${timeline[0].year}, seharusnya 1950 atau lebih awal`,
    );
    const latest = timeline[timeline.length - 1].year;
    assert(
      latest >= new Date().getFullYear() - 2,
      `tonggak terakhir ${latest}, terlalu jauh dari tahun berjalan`,
    );
  });
  check('timeline tersusun kronologis', () => {
    for (let index = 1; index < timeline.length; index += 1) {
      assert(
        timeline[index].year >= timeline[index - 1].year,
        `urutan tahun salah di indeks ${index}`,
      );
    }
  });
  check('pemilihan topik melewati yang sudah ada', () => {
    const used = new Set([timeline[0].slug]);
    const next = timeline.find((item) => !used.has(item.slug));
    assert(next && next.slug !== timeline[0].slug, 'pemilihan topik gagal');
    assert(
      next.year >= timeline[0].year,
      'topik berikutnya tidak boleh lebih awal',
    );
  });

  const failed = results.filter((result) => !result.ok);
  for (const result of results) {
    const mark = result.ok ? 'OK  ' : 'FAIL';
    console.log(`${mark} ${result.name}${result.ok ? '' : ` -> ${result.error}`}`);
  }
  console.log(`\n${results.length - failed.length}/${results.length} uji lulus`);

  if (failed.length > 0) process.exitCode = 1;
}

main().catch(async (error) => {
  annotate('error', error.message);
  await appendSummary(
    `## Auto-post AI\n\n- Status: **gagal**\n- Error: ${error.message}\n`,
  );
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
