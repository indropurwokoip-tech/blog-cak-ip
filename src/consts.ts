export const SITE = {
  title: 'Blog Cak IP',
  description:
    'Catatan, cerita, dan pelajaran dari keseharian — ditulis pelan-pelan oleh Cak IP.',
  author: 'Cak IP',
  role: 'Penulis & pembelajar',
  location: 'Surabaya, Indonesia',
  url: 'https://indropurwokoip-tech.github.io/blog-cak-ip',
  email: 'halo@cakip.dev',
} as const;

export const NAV_LINKS = [
  { label: 'Beranda', href: '/' },
  { label: 'Artikel', href: '/blog' },
  { label: 'Tentang', href: '/about' },
] as const;

export const SOCIALS = [
  { label: 'GitHub', handle: '@cakip', href: 'https://github.com/cakip', icon: 'github' },
  {
    label: 'Instagram',
    handle: '@cakip',
    href: 'https://instagram.com/cakip',
    icon: 'instagram',
  },
  { label: 'X', handle: '@cakip', href: 'https://x.com/cakip', icon: 'x' },
  {
    label: 'Email',
    handle: 'halo@cakip.dev',
    href: 'mailto:halo@cakip.dev',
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
