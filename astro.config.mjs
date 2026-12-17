import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { resolveSiteUrl } from './src/cms/site-url.mjs';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', fileURLToPath(new URL('.', import.meta.url)), 'PUBLIC_'), ...process.env };
const siteUrl = resolveSiteUrl(env, read('./cms.config.json').siteUrl);
// Astro takes the origin as `site`. A path on it (github.io/<repo>) is the base, set with PUBLIC_BASE_PATH.
const site = siteUrl ? new URL(siteUrl).origin : undefined;
const basePath = (env.PUBLIC_BASE_PATH ?? '').replace(/^\/+|\/+$/g, '');
const base = basePath ? `/${basePath}` : '/';
if (!site) console.warn('[cms] No site URL: sitemap and absolute canonical URLs are skipped');

/** Routes whose SEO file says robots.index = false stay out of the sitemap. */
const noindex = new Set(
  readdirSync(new URL('./content/seo', import.meta.url))
    .filter((name) => name.endsWith('.json') && read(`./content/seo/${name}`).robots?.index === false)
    .map((name) => name.replace(/\.json$/, ''))
    .map((slug) => (slug === 'home' ? '/' : `/${slug.replaceAll('--', '/')}`)),
);

const route = (url) => {
  const path = new URL(url).pathname.replace(/\/+$/, '');
  return base !== '/' && path.startsWith(base) ? path.slice(base.length) || '/' : path || '/';
};

/** Astro skips src/pages/_* on its own, so the CMS endpoints are injected. */
const cmsRoutes = {
  name: 'cms-routes',
  hooks: {
    'astro:config:setup': ({ injectRoute }) => {
      injectRoute({ pattern: '/_cms/blocks', entrypoint: './src/pages/_cms/blocks.astro', prerender: true });
      injectRoute({ pattern: '/_cms/manifest.json', entrypoint: './src/pages/_cms/manifest.json.ts', prerender: true });
    },
  },
};

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'directory' },
  integrations: [
    cmsRoutes,
    // The sitemap needs absolute URLs, so it is skipped without a site URL.
    ...(site
      ? [
          sitemap({
            filter: (url) => {
              const path = route(url);
              return !path.startsWith('/_cms') && path !== '/404' && !noindex.has(path);
            },
          }),
        ]
      : []),
  ],
  vite: { plugins: [tailwindcss()] },
  devToolbar: { enabled: false },
});
