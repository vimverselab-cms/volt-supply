/**
 * The public address of the site, resolved in one place (astro.config.mjs, seo.ts, cms-check).
 * Order: PUBLIC_SITE_URL, cms.config.json siteUrl, then what the hosting platform provides
 * (Netlify URL, Vercel VERCEL_PROJECT_PRODUCTION_URL, Cloudflare Pages CF_PAGES_URL).
 * Returns '' when there is none: the site then builds with relative URLs and no sitemap.
 *
 * @param {Record<string, string | undefined>} env
 * @param {string | null | undefined} configUrl
 * @returns {string}
 */
export function resolveSiteUrl(env, configUrl) {
  const clean = (value) => (typeof value === 'string' ? value.trim() : '');
  const vercel = clean(env.VERCEL_PROJECT_PRODUCTION_URL);
  const url =
    clean(env.PUBLIC_SITE_URL) ||
    clean(configUrl) ||
    clean(env.URL) ||
    (vercel ? (/^https?:\/\//.test(vercel) ? vercel : `https://${vercel}`) : '') ||
    clean(env.CF_PAGES_URL);
  return url.replace(/\/+$/, '');
}
