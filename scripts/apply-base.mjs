/**
 * Runs after `astro build`. Astro's `base` only rewrites what Astro itself emits; this theme also has
 * root-relative paths in its own markup, scripts and styles ("/assets/img/a.svg", "/order", "/").
 * With PUBLIC_BASE_PATH=/repo they all get the prefix. Without it nothing changes.
 *   node scripts/apply-base.mjs [dist-folder]
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', root, 'PUBLIC_'), ...process.env };
const path = (env.PUBLIC_BASE_PATH ?? '').replace(/^\/+|\/+$/g, '');
if (!path) {
  console.log('apply-base: no PUBLIC_BASE_PATH, nothing to do');
  process.exit(0);
}
const base = `/${path}`;
const dist = join(root, process.argv[2] ?? 'dist');

// First path segments that exist in the build: folders, pages and files, but not Astro's own `_` ones.
const known = readdirSync(dist)
  .filter((name) => !name.startsWith('_') && name !== 'index.html')
  .map((name) => name.replace(/\.html$/, ''))
  .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const segment = `(?=(?:${known.join('|')})(?:[/"'\`?#]))`;

const rules = [
  // "/assets/x", '/order?id=', `/product` in markup, scripts and inline styles
  [new RegExp(`(["'\`])/${segment}`, 'g'), `$1${base}/`],
  // "/#top", "/?x"
  [/(["'`])\/(?=[#?])/g, `$1${base}/`],
  // href="/" and friends
  [/\b((?:href|action|data-[\w-]+)=)(["'])\/(?=\2)/g, `$1$2${base}/`],
  // location.href = "/", location.assign("/")
  [/(\blocation(?:\.href)?\s*=\s*|\.assign\(\s*|\.replace\(\s*)(["'])\/(?=\2)/g, `$1$2${base}/`],
  // url(/assets/x.svg)
  [new RegExp(`url\\(\\s*(["']?)/${segment}`, 'g'), `url($1${base}/`],
];

// Only inside script code: a lone "/" is a link in `x ? a : "/"` and `href: "/"`, and the home test `pathname === "/"`.
// In stylesheets it can be a separator (content: "/"), so these never run there.
const scriptRules = [
  [/([:?]\s*)(["'])\/(?=\2)/g, `$1$2${base}/`],
  [/(\bpathname\s*===?\s*)(["'])\/(?=\2)/g, `$1$2${base}/`],
];
const apply = (text, list) => {
  for (const [pattern, replacement] of list) {
    edits += (text.match(pattern) ?? []).length;
    text = text.replace(pattern, replacement);
  }
  return text;
};

let files = 0;
let edits = 0;
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const file = join(dir, entry);
    if (statSync(file).isDirectory()) walk(file);
    else if (/\.(html|js|css)$/.test(entry) && !file.includes('_astro')) {
      let text = readFileSync(file, 'utf8');
      const before = text;
      text = apply(text, rules);
      if (entry.endsWith('.js')) text = apply(text, scriptRules);
      if (entry.endsWith('.html')) text = text.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g, (_, open, code, close) => open + apply(code, scriptRules) + close);
      if (text !== before) {
        writeFileSync(file, text);
        files++;
      }
    }
  }
};
walk(dist);
console.log(`apply-base: ${edits} paths prefixed with ${base} in ${files} files`);
