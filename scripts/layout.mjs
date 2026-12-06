// Shared page shell for generated pages. Links are root-relative (the site deploys at the domain root).
export const UPDATED = '5 December 2026';
export const UPDATED_ISO = '2026-12-05';
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const money = (n) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(n);

export const header = `<header class="site-header"><div class="container header-inner">
<a aria-label="Aussie Calculator home" class="brand" href="/"><span class="brand-mark">A</span><span>Aussie Calculator<small>Australian calculators</small></span></a>
<div class="header-tools"><button aria-expanded="false" class="search-toggle" id="search-toggle" type="button">Search</button><button aria-expanded="false" aria-label="Open navigation" class="menu-toggle" id="menu-toggle" type="button">Menu</button></div>
<nav aria-label="Main navigation" class="main-nav" id="main-nav"><a href="/#calculator-directory">Calculators</a><a href="/salary-calculator-australia/">Salary</a><a href="/salary/">After-tax pay</a><a href="/tax-rates.html">Tax rates</a><a href="/blog/">Guides</a><a href="/about.html">About</a></nav>
</div></header>`;

const col = (title, links) => `<div class="footer-col"><h3>${title}</h3>${links.map(([t, u]) => `<a href="${u}">${t}</a>`).join('')}</div>`;
export const footer = `<footer class="site-footer"><div class="container"><div class="footer-top">
<div class="footer-brand"><a class="brand" href="/"><span class="brand-mark">A</span><span>Aussie Calculator<small>Australian calculators</small></span></a><p>Practical calculators and plain-English guides for Australian pay, tax, work and family questions.</p></div>
${col('Pay and tax', [['Salary calculator', '/salary-calculator-australia/'], ['Income tax', '/income-tax-calculator-australia/'], ['PAYG withholding', '/payg-withholding-calculator/'], ['Tax refund', '/tax-refund-calculator/'], ['Capital gains tax', '/capital-gains-tax-calculator/'], ['HECS repayment', '/hecs-repayment-calculator/'], ['Salary sacrifice', '/salary-sacrifice-calculator/'], ['Pay rise compare', '/pay-rise-calculator/'], ['2027 tax cut', '/tax-cut-2027-calculator/']])}
${col('Work and family', [['Annual leave', '/annual-leave-calculator/'], ['Business days', '/business-days-calculator/'], ['Working days 2027', '/working-days-2027/'], ['Redundancy pay', '/redundancy-pay-calculator/'], ['Family Tax Benefit', '/family-tax-benefit-calculator/'], ['After-tax pay by salary', '/salary/'], ['Pay tables', '/pay-tables/'], ['Guides', '/blog/']])}
${col('About', [['About us', '/about.html'], ['How it works', '/how-it-works.html'], ['Tax rates', '/tax-rates.html'], ['Contact', '/contact.html'], ['Privacy', '/privacy.html'], ['Terms and disclaimer', '/terms.html']])}
</div><div class="footer-bottom"><span>© 2026 Aussie Calculator. Independent calculator project.</span><span class="disclaimer-footer">General estimates only. Not affiliated with the ATO or Australian Government.</span></div></div></footer>`;

const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

export function faqBlock(faqs) {
  if (!faqs?.length) return '';
  return `<section class="section" id="faqs"><div class="container narrow"><h2>Common questions</h2><div class="content-card"><div class="faq-list">${faqs.map(([q, a]) => `<div class="faq-item"><button aria-expanded="false" class="faq-question" type="button"><span>${esc(q)}</span><span>+</span></button><div class="faq-answer"><p>${esc(a)}</p></div></div>`).join('')}</div></div></div></section>`;
}

export const sources = (list) => `<h2>Sources</h2><ul>${list.map(([t, u]) => `<li><a href="${u}" rel="noopener" target="_blank">${esc(t)}</a></li>`).join('')}</ul>`;

export function page({ path, title, description, crumbs, h1, intro, body, faqs, extraScripts = [], schema = [], home = false }) {
  const url = `__SITE_URL__${path}`;
  const trail = [['Home', '/'], ...(crumbs || [])];
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `__SITE_URL__${p}` })) };
  const faqSchema = faqs?.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) }] : [];
  const intro_ = home ? '' : `<section class="page-hero"><div class="container"><nav class="breadcrumbs" aria-label="Breadcrumb">${trail.slice(0, -1).map(([n, p]) => `<a href="${p}">${esc(n)}</a> / `).join('')}${esc(trail.at(-1)[0])}</nav><h1>${esc(h1)}</h1><p>${intro}</p></div></section>`;
  return `<!DOCTYPE html>
<html lang="en-AU"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="theme-color" content="#122d43"/>
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"/><meta name="robots" content="index,follow,max-image-preview:large"/>
<link rel="canonical" href="${url}"/><meta property="og:type" content="website"/><meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(description)}"/><meta property="og:url" content="${url}"/><meta property="og:locale" content="en_AU"/><meta property="og:image" content="__SITE_URL__/assets/og-image.png"/><meta name="twitter:card" content="summary_large_image"/>
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg"/><link rel="stylesheet" href="/assets/css/styles.css"/>${[breadcrumb, ...faqSchema, ...schema].map(ld).join('')}</head>
<body><a class="skip-link" href="#main-content">Skip to content</a>${header}
<main id="main-content">${intro_}${body}${faqBlock(faqs)}</main>
<p class="page-review-meta">Last updated: ${UPDATED} · Calculation method and sources documented by Aussie Calculator. Not independently reviewed by a registered tax agent or lawyer.</p>
${footer}<script defer src="/assets/js/site.js"></script><script type="module" src="/assets/js/common.js"></script>${extraScripts.map((s) => `<script type="module" src="${s}"></script>`).join('')}</body></html>
`;
}
