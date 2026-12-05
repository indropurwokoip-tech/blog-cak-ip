/**
 * Prefix a root-relative path with the deployment base path.
 * With the default base ("/") this returns the path unchanged, so the same
 * links work in local development and on GitHub Pages project sites.
 */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const withBase = (path: string) => {
  if (!path.startsWith('/')) return path;
  if (!base || path === base || path.startsWith(`${base}/`)) return path;
  return `${base}${path}`;
};
