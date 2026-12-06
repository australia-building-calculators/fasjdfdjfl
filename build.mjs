// Builds the public site into dist/. Netlify supplies URL for production/deploy previews.
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const config = JSON.parse(readFileSync('site.config.json', 'utf8'));
const rawSiteUrl = process.env.URL || process.env.DEPLOY_PRIME_URL || config.siteUrl;
if (!rawSiteUrl) throw new Error('A site URL is required. Netlify sets URL automatically; for a local build set URL=https://your-preview-domain.');
let parsedSiteUrl;
try { parsedSiteUrl = new URL(rawSiteUrl); } catch { throw new Error('The deployment URL must be a valid absolute URL.'); }
if (!['https:', 'http:'].includes(parsedSiteUrl.protocol) || parsedSiteUrl.username || parsedSiteUrl.password || parsedSiteUrl.search || parsedSiteUrl.hash) {
  throw new Error('The site URL must be a clean http(s) origin without credentials, query or fragment.');
}
if (parsedSiteUrl.pathname !== '/') throw new Error('Deploy this static website at the domain root; URL must not include a repository subdirectory.');
if (process.env.CONTEXT === 'production' && parsedSiteUrl.protocol !== 'https:') throw new Error('Production builds must use HTTPS.');
const siteUrl = parsedSiteUrl.origin.replace(/\/+$/, '');
const gscToken = (config.googleSiteVerification || '').trim();
if (gscToken && !/^[A-Za-z0-9_-]{20,100}$/.test(gscToken)) throw new Error('googleSiteVerification in site.config.json must be only the token from the Google Search Console HTML tag (the content value).');
const email = (config.contactEmail || '').trim();
if (email && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) throw new Error('contactEmail in site.config.json is not a valid email address.');
const contact = email
  ? `Email us at <a href="mailto:${email}">${email}</a>.`
  : 'Use our <a href="/contact.html">contact form</a> to send a correction or question.';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
const isPublic = (name) => name === 'assets' || name.endsWith('.html') || name === 'robots.txt' || name === 'sitemap.xml'
  || name === '_headers' || name.endsWith('-calculator') || name.endsWith('-calculator-australia') || ['blog', 'salary', 'pay-tables', 'working-days-2027'].includes(name);
for (const name of readdirSync('.')) if (isPublic(name)) cpSync(name, join('dist', name), { recursive: true });

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});
// Give CSS and JS a content-based version so browsers never keep an old tax engine.
const version = createHash('sha256').update(walk('dist/assets').filter((f) => ['.js', '.css'].includes(extname(f))).sort().map((f) => readFileSync(f, 'utf8')).join('')).digest('hex').slice(0, 10);
for (const file of walk('dist')) {
  const type = extname(file);
  if (type !== '.html' && type !== '.js') continue;
  const text = readFileSync(file, 'utf8');
  writeFileSync(file, type === '.html'
    ? text.replace(/((?:src|href)="[^"]*assets\/[^"?#]+\.(?:js|css))"/g, `$1?v=${version}"`)
    : text.replace(/(from\s+['"]\.\/[^'"?]+\.js)(['"])/g, `$1?v=${version}$2`));
}
const htmlFiles = walk('dist').filter((file) => extname(file) === '.html');
for (const file of walk('dist')) {
  if (!['.html', '.xml', '.txt'].includes(extname(file))) continue;
  let text = readFileSync(file, 'utf8').replaceAll('__SITE_URL__', siteUrl).replaceAll('__CONTACT__', contact);
  if (gscToken && extname(file) === '.html' && /<head[^>]*>/.test(text)) text = text.replace(/<head[^>]*>/, (m) => `${m}<meta name="google-site-verification" content="${gscToken}">`);
  writeFileSync(file, text);
}

// Preserve published lastmod values when building from a source ZIP; in Git builds,
// use the latest committed date for each page so dates change only when a file changes.
const priorLastmod = new Map();
if (existsSync('sitemap.xml')) {
  const oldMap = readFileSync('sitemap.xml', 'utf8');
  for (const match of oldMap.matchAll(/<url>\s*<loc>[^<]*?([^/<]+(?:\/|\.html)?)[^<]*<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)) {
    // Exact URL matching below is more reliable; this map is only a ZIP fallback.
  }
  for (const block of oldMap.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block[1].match(/<loc>(.*?)<\/loc>/)?.[1];
    const date = block[1].match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
    if (loc && date) priorLastmod.set(loc.replace('__SITE_URL__', siteUrl), date);
  }
}
function routeFor(file) {
  const rel = relative('dist', file).split('\\').join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
}
function committedDate(file) {
  try {
    const value = execFileSync('git', ['log', '-1', '--format=%cs', '--', relative('dist', file)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  } catch { /* A user-provided ZIP may not include .git history. */ }
  return null;
}
const indexablePages = htmlFiles.filter((file) => {
  const rel = relative('dist', file).split('\\').join('/');
  const html = readFileSync(file, 'utf8');
  return rel !== '404.html' && !/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);
}).sort((a, b) => routeFor(a).localeCompare(routeFor(b)));
const sitemapEntries = indexablePages.map((file) => {
  const route = routeFor(file);
  const url = `${siteUrl}${route}`;
  const date = committedDate(file) || priorLastmod.get(url);
  return `<url><loc>${url}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`;
});
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${sitemapEntries.join('\n  ')}\n</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

console.log(`Built dist/ for ${siteUrl}; ${indexablePages.length} indexable pages${email ? '' : '; contact form is configured without an owner notification address'}.`);
