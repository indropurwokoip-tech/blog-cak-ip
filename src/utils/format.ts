export type Accent = 'clay' | 'sage';

type AccentStyle = {
  cover: string;
  orb: string;
  ring: string;
  tag: string;
};

export const accentStyles: Record<Accent, AccentStyle> = {
  clay: {
    cover: 'from-clay-600 via-clay-700 to-clay-900',
    orb: 'bg-clay-300/25',
    ring: 'border-clay-100/25',
    tag: 'bg-clay-100 text-clay-800 dark:bg-clay-900/50 dark:text-clay-200',
  },
  sage: {
    cover: 'from-sage-600 via-sage-700 to-sage-900',
    orb: 'bg-sage-300/25',
    ring: 'border-sage-100/25',
    tag: 'bg-sage-100 text-sage-800 dark:bg-sage-900/50 dark:text-sage-200',
  },
};

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function formatDateShort(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function readingTime(body?: string): number {
  if (!body) return 1;
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function sortByDate<T extends { data: { pubDate: Date } }>(entries: T[]): T[] {
  return [...entries].sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );
}
