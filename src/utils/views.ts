/**
 * Penyimpanan sementara jumlah tayangan artikel.
 *
 * Data disimpan di LocalStorage browser (bukan database), sehingga angka
 * hanya mencerminkan kunjungan di perangkat/peramban yang sama. Kunci
 * diberi versi agar mudah dimigrasikan atau direset di masa depan.
 */
export const VIEWS_STORAGE_KEY = 'cakip-blog-views-v1';

export type ViewCounts = Record<string, number>;

function sanitizeCounts(raw: unknown): ViewCounts {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};

  const counts: ViewCounts = {};

  for (const [slug, value] of Object.entries(raw as Record<string, unknown>)) {
    const count = Number(value);
    if (slug && Number.isFinite(count) && count > 0) {
      counts[slug] = Math.floor(count);
    }
  }

  return counts;
}

export function readViewCounts(): ViewCounts {
  if (typeof window === 'undefined') return {};

  try {
    const raw = window.localStorage.getItem(VIEWS_STORAGE_KEY);
    return raw ? sanitizeCounts(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function writeViewCounts(counts: ViewCounts): void {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(VIEWS_STORAGE_KEY, JSON.stringify(counts));
  } catch {
    // LocalStorage dapat tidak tersedia (mode privat/kuota penuh); abaikan.
  }
}

/** Menambah satu tayangan untuk slug tertentu dan mengembalikan total barunya. */
export function incrementView(slug: string): number {
  const counts = readViewCounts();
  const next = (counts[slug] ?? 0) + 1;
  counts[slug] = next;
  writeViewCounts(counts);
  return next;
}

export function resetViewCounts(): void {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(VIEWS_STORAGE_KEY);
  } catch {
    // abaikan
  }
}
