import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname, resolve } from 'node:path';

const root = resolve('dist');
const siteUrl = process.env.URL || process.env.DEPLOY_PRIME_URL || JSON.parse(readFileSync('site.config.json', 'utf8')).siteUrl;
if (!siteUrl) throw new Error('Set URL or site.config.json siteUrl before build verification.');
const origin = new URL(siteUrl).origin;
const errors = [];
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const file = join(dir, name);
  return statSync(file).isDirectory() ? walk(file) : [file];
});
const allFiles = walk(root);
const htmlFiles = allFiles.filter((file) => extname(file) === '.html');
const routeFor = (file) => {
  const rel = relative(root, file).split('\\').join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
};
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '\"').replace(/&#39;|&#x27;/gi, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const attr = (tag, name) => tag?.match(new RegExp(`\\b${name}=[\"']([^\"']*)[\"']`, 'i'))?.[1];
const findTag = (html, selector, attribute, expected) => [...html.matchAll(new RegExp(`<${selector}\\b[^>]*>`, 'gi'))].map((m) => m[0]).find((tag) => attr(tag, attribute)?.toLowerCase() === expected.toLowerCase());  
const indexable = htmlFiles.filter((file) => {
  const rel = relative(root, file).split('\\').join('/');
  const html = readFileSync(file, 'utf8');

  // Ignore Google's verification HTML file in SEO checks
  const isGoogleVerificationFile = /^google[a-z0-9_-]+\.html$/i.test(rel);

  return rel !== '404.html'
    && !isGoogleVerificationFile
    && !/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);
});
if (htmlFiles.length < 54) errors.push(`Expected at least 54 HTML pages; found ${htmlFiles.length}.`);
const titles = new Map(), descriptions = new Map(), expectedUrls = new Set();
let calculatorCount = 0;
for (const file of indexable) {
  const html = readFileSync(file, 'utf8');
  const route = routeFor(file);
  const expectedUrl = `${origin}${route}`;
  expectedUrls.add(expectedUrl);
  if (!/<html[^>]+lang=["']en-AU["']/i.test(html)) errors.push(`${route}: missing lang="en-AU".`);
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '').trim();
  const descriptionTag = findTag(html, 'meta', 'name', 'description');
  const desc = decode(attr(descriptionTag, 'content') || '').trim();
  if (!title) errors.push(`${route}: missing title.`);
  else if (titles.has(title)) errors.push(`${route}: duplicate title with ${titles.get(title)}.`);
  else titles.set(title, route);
  if (!desc) errors.push(`${route}: missing meta description.`);
  else if (descriptions.has(desc)) errors.push(`${route}: duplicate description with ${descriptions.get(desc)}.`);
  else descriptions.set(desc, route);
  const canonical = attr(findTag(html, 'link', 'rel', 'canonical'), 'href');
  if (canonical !== expectedUrl) errors.push(`${route}: canonical is missing or incorrect (expected ${expectedUrl}).`);
  const ogUrl = attr(findTag(html, 'meta', 'property', 'og:url'), 'content');
  if (ogUrl !== expectedUrl) errors.push(`${route}: og:url is missing or incorrect.`);
  const ogImage = attr(findTag(html, 'meta', 'property', 'og:image'), 'content');
  if (!ogImage || !ogImage.startsWith(`${origin}/`)) errors.push(`${route}: og:image must be an absolute URL on the current site.`);
  else {
    const imagePath = resolve(root, decodeURIComponent(new URL(ogImage).pathname).replace(/^\//, ''));
    if (!existsSync(imagePath)) errors.push(`${route}: og:image file is missing (${ogImage}).`);
  }
  if (/__SITE_URL__|localhost|127\.0\.0\.1|YOUR-DOMAIN|example\.com/i.test(html)) errors.push(`${route}: unresolved URL placeholder or local URL.`);
  if (/\bdata-tool=["'][^"']+["']/.test(html) || route === '/salary-calculator-australia/') calculatorCount += 1;

  const idSet = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => decode(m[1])));
  for (const m of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)) {
    const href = decode(m[1]).trim();
    if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:|data:)/i.test(href)) {
      if (href.startsWith('#') && href.length > 1 && !idSet.has(href.slice(1))) errors.push(`${route}: broken in-page anchor ${href}.`);
      continue;
    }
    let target;
    try { target = new URL(href, expectedUrl); } catch { errors.push(`${route}: invalid link ${href}.`); continue; }
    if (target.origin !== origin) continue;
    let pathname;
    try { pathname = decodeURIComponent(target.pathname); } catch { errors.push(`${route}: invalid URL encoding in link ${href}.`); continue; }
    const targetPath = resolve(root, `.${pathname}`);
    if (!targetPath.startsWith(`${root}/`) && targetPath !== root && targetPath !== join(root, 'index.html')) { errors.push(`${route}: link escapes the site root (${href}).`); continue; }
    let targetFile = targetPath;
    if (existsSync(targetPath) && statSync(targetPath).isDirectory()) targetFile = join(targetPath, 'index.html');
    else if (!existsSync(targetPath) && !extname(targetPath)) targetFile = join(targetPath, 'index.html');
    if (!existsSync(targetFile)) { errors.push(`${route}: broken internal link ${href}.`); continue; }
    if (target.hash && target.hash.length > 1 && !target.hash.includes('=') && extname(targetFile) === '.html') {
      const targetHtml = readFileSync(targetFile, 'utf8');
      const anchorId = decodeURIComponent(target.hash.slice(1));
      if (!new RegExp(`\\bid=["']${anchorId.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}["']`).test(targetHtml)) errors.push(`${route}: broken anchor ${href}.`);
    }
  }

  const ldScripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const parsedSchemas = [];
  for (const script of ldScripts) {
    try { parsedSchemas.push(JSON.parse(script[1])); }
    catch { errors.push(`${route}: invalid JSON-LD block.`); }
  }
  if (!parsedSchemas.some((schema) => (Array.isArray(schema['@graph']) ? schema['@graph'] : [schema]).some((item) => item['@type'] === 'BreadcrumbList'))) errors.push(`${route}: BreadcrumbList schema is missing.`);
  for (const schema of parsedSchemas) {
    const faqSchemas = (Array.isArray(schema['@graph']) ? schema['@graph'] : [schema]).filter((item) => item['@type'] === 'FAQPage');
    for (const faq of faqSchemas) {
      const schemaQuestions = (faq.mainEntity || []).map((q) => q.name?.trim()).filter(Boolean);
      const visibleQuestions = [...html.matchAll(/<button[^>]*class=["'][^"']*faq-question[^"']*["'][^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>/gi)].map((m) => decode(m[1].replace(/<[^>]+>/g, '')).trim());
      if (schemaQuestions.length !== visibleQuestions.length || schemaQuestions.some((q, i) => q !== visibleQuestions[i])) errors.push(`${route}: FAQPage schema does not exactly match the visible FAQ questions.`);
    }
  }
}
if (calculatorCount !== 13) errors.push(`Expected 13 calculator pages; found ${calculatorCount}.`);

const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
if (sitemapUrls.length !== expectedUrls.size) errors.push(`Sitemap has ${sitemapUrls.length} URLs but ${expectedUrls.size} indexable pages exist.`);
for (const url of expectedUrls) if (!sitemapUrls.includes(url)) errors.push(`Sitemap is missing ${url}.`);
for (const url of sitemapUrls) if (!expectedUrls.has(url)) errors.push(`Sitemap contains a non-indexable or unknown page: ${url}.`);
if (/__SITE_URL__|localhost|127\.0\.0\.1/i.test(sitemap)) errors.push('Sitemap contains unresolved/local URLs.');
const robots = readFileSync(join(root, 'robots.txt'), 'utf8');
if (!robots.includes(`Sitemap: ${origin}/sitemap.xml`)) errors.push('robots.txt does not reference the generated sitemap URL.');
if (!existsSync(join(root, '404.html'))) errors.push('Custom 404 page is missing.');
if (errors.length) {
  console.error(`Build verification failed (${errors.length} issue(s)):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`Build verified: ${indexable.length} indexable pages, ${calculatorCount} calculators, unique metadata, canonicals, OG images, JSON-LD, breadcrumbs, FAQs, links and sitemap.`);
