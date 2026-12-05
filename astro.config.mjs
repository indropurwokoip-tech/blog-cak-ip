// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// `BASE_PATH` is set by the GitHub Pages workflow (e.g. `/blog-cak-ip`).
// Locally it stays empty so the dev server keeps serving from `/`.
const base = process.env.BASE_PATH || '/';
const site = process.env.SITE_URL || 'https://indropurwokoip-tech.github.io';

// https://astro.build/config
export default defineConfig({
  site,
  base,
  markdown: {
    shikiConfig: {
      theme: 'github-dark-dimmed',
      wrap: true,
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
