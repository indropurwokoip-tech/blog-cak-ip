export const SITE = {
  title: 'Blog Cak IP',
  description:
    'Catatan, cerita, dan pelajaran dari keseharian — ditulis pelan-pelan oleh Cak IP.',
  author: 'Cak IP',
  role: 'Petualang IT, Penulis & Pembelajar',
  location: 'Pondok Gede, Bekasi',
  url: 'https://indropurwokoip-tech.github.io/blog-cak-ip',
  email: 'indro.purwoko.ip@gmail.com',
} as const;

export const NAV_LINKS = [
  { label: 'Beranda', href: '/' },
  { label: 'Artikel', href: '/blog' },
  { label: 'Arsip', href: '/arsip' },
  { label: 'Game', href: '/game' },
  { label: 'Tentang', href: '/about' },
] as const;

/**
 * Analytics pengunjung (opsional).
 *
 * Nilai dibaca saat build dari environment variable, sehingga bisa diatur
 * lewat repository variable GitHub Actions tanpa mengubah kode.
 * Isi salah satu (Cloudflare diprioritaskan bila keduanya diisi):
 * - PUBLIC_CF_ANALYTICS_TOKEN  → Cloudflare Web Analytics
 * - PUBLIC_UMAMI_WEBSITE_ID    → Umami Cloud / self-hosted
 * - PUBLIC_UMAMI_SCRIPT_URL    → opsional, untuk Umami self-hosted
 */
const env = import.meta.env as unknown as Record<string, string | undefined>;
const envValue = (key: string) => (env[key] ?? '').trim();

export const ANALYTICS = {
  cloudflareToken: envValue('PUBLIC_CF_ANALYTICS_TOKEN'),
  umamiWebsiteId: envValue('PUBLIC_UMAMI_WEBSITE_ID'),
  umamiScriptUrl:
    envValue('PUBLIC_UMAMI_SCRIPT_URL') || 'https://cloud.umami.is/script.js',
} as const;

export const SOCIALS = [
  {
    label: 'GitHub',
    handle: '@indropurwokoip-tech',
    href: 'https://github.com/indropurwokoip-tech',
    icon: 'github',
  },
  {
    label: 'Instagram',
    handle: '@indropurwoko',
    href: 'https://instagram.com/indropurwoko',
    icon: 'instagram',
  },
  {
    label: 'X',
    handle: '@indropurwoko',
    href: 'https://x.com/indropurwoko',
    icon: 'x',
  },
  {
    label: 'Email',
    handle: 'indro.purwoko.ip@gmail.com',
    href: 'mailto:indro.purwoko.ip@gmail.com',
    icon: 'mail',
  },
] as const;

export const TOPICS = [
  'Menulis',
  'Produktivitas',
  'Web Development',
  'Astro',
  'Tailwind CSS',
  'Refleksi',
] as const;
