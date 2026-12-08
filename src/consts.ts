export const SITE = {
  title: 'Blog Cak IP',
  description:
    'Catatan, cerita, dan pelajaran dari keseharian — ditulis pelan-pelan oleh Cak IP.',
  author: 'Cak IP',
  role: 'Petualang IT, Penulis & Pembelajar',
  location: 'Surabaya, Indonesia',
  url: 'https://indropurwokoip-tech.github.io/blog-cak-ip',
  email: 'indro.purwoko.ip@gmail.com',
} as const;

export const NAV_LINKS = [
  { label: 'Beranda', href: '/' },
  { label: 'Artikel', href: '/blog' },
  { label: 'Tentang', href: '/about' },
] as const;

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
