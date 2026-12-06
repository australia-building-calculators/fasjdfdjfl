// Dependency-free Chromium smoke test for the generated static site.
// Requires a local Chromium/Chrome binary, configurable with CHROMIUM_PATH.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';

const dist = resolve('dist');
if (!existsSync(join(dist, 'index.html'))) {
  throw new Error('dist/ is missing. Run npm run build with URL=https://your-preview-domain first.');
}

const routes = [
  '/',
  '/salary-calculator-australia/',
  '/income-tax-calculator-australia/',
  '/payg-withholding-calculator/',
  '/tax-refund-calculator/',
  '/capital-gains-tax-calculator/',
  '/annual-leave-calculator/',
  '/business-days-calculator/',
  '/redundancy-pay-calculator/',
  '/family-tax-benefit-calculator/'
];
const widths = [320, 375, 390, 430, 768, 1024, 1440];
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

async function freePort() {
  const server = net.createServer();
  await new Promise((resolvePromise, reject) => server.listen(0, '127.0.0.1', (err) => err ? reject(err) : resolvePromise()));
  const { port } = server.address();
  await new Promise((resolvePromise) => server.close(resolvePromise));
  return port;
}

const server = createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
  catch { res.writeHead(400).end('Bad request'); return; }
  let file = resolve(dist, `.${pathname}`);
  if (file !== dist && !file.startsWith(`${dist}${sep}`)) { res.writeHead(403).end('Forbidden'); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && !extname(file)) file = join(file, 'index.html');
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': mime[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});

const chromePath = process.env.CHROMIUM_PATH || 'chromium';
const versionCheck = spawnSync(chromePath, ['--version'], { encoding: 'utf8' });
if (versionCheck.error || versionCheck.status !== 0) {
  throw new Error(`Chromium was not found. Install Chromium or set CHROMIUM_PATH. ${versionCheck.error?.message || ''}`);
}

let chrome;
let ws;
let tempProfile;
let client;
const failures = [];
const pageErrors = [];
const testResults = [];

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    socket.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (message.id && this.pending.has(message.id)) {
        const pending = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result || {});
      } else if (message.method === 'Runtime.exceptionThrown') {
        pageErrors.push(message.params.exceptionDetails?.text || 'Uncaught browser exception');
      } else if (message.method === 'Log.entryAdded' && message.params.entry?.level === 'error') {
        const entry = message.params.entry;
        if (entry.source !== 'network') pageErrors.push(entry.text || 'Browser console error');
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolvePromise, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 12000);
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolvePromise(value); },
        reject: (error) => { clearTimeout(timer); reject(error); }
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const response = await this.send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true, userGesture: true
    });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.text || 'Page evaluation failed');
    return response.result?.value;
  }
}


try {
  const port = await freePort();
  await new Promise((resolvePromise, reject) => server.listen(port, '127.0.0.1', (err) => err ? reject(err) : resolvePromise()));
  tempProfile = await mkdtemp(join(tmpdir(), 'aussie-calculator-chrome-'));
  const debugPort = await freePort();
  chrome = spawn(chromePath, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    `--remote-debugging-port=${debugPort}`, '--remote-allow-origins=*',
    `--user-data-dir=${tempProfile}`, 'about:blank'
  ], { stdio: 'ignore' });

  let browserInfo;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (chrome.exitCode !== null) throw new Error(`Chromium exited with code ${chrome.exitCode}.`);
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      if (response.ok) { browserInfo = await response.json(); break; }
    } catch { /* Chromium is still starting. */ }
    await sleep(150);
  }
  if (!browserInfo) throw new Error('Timed out while starting Chromium remote debugging.');

  const targetResponse = await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' });
  if (!targetResponse.ok) throw new Error('Could not create a Chromium test tab.');
  const target = await targetResponse.json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolvePromise, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out connecting to Chromium.')), 8000);
    ws.addEventListener('open', () => { clearTimeout(timer); resolvePromise(); }, { once: true });
    ws.addEventListener('error', () => { clearTimeout(timer); reject(new Error('Chromium WebSocket connection failed.')); }, { once: true });
  });
  client = new CdpClient(ws);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Log.enable');
  await client.send('Network.enable');
  await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

  async function navigateAndWait(url) {
    const navigation = await client.send('Page.navigate', { url });
    if (navigation.errorText) {
      throw new Error(`Chromium could not open the local preview (${navigation.errorText}). Run this optional smoke test on your own computer or a CI runner that permits local browser navigation.`);
    }
    const expectedUrl = JSON.stringify(url);
    let loaded = false;
    for (let i = 0; i < 160; i += 1) {
      try {
        loaded = await client.evaluate(`location.href === ${expectedUrl} && document.readyState === \"complete\"`);
        if (loaded) break;
      } catch { /* Execution context is being recreated during navigation. */ }
      await sleep(50);
    }
    if (!loaded) throw new Error(`Timed out loading ${url}`);
    await sleep(120);
  }

  for (const width of widths) {
    await client.send('Emulation.setDeviceMetricsOverride', {
      width, height: 900, deviceScaleFactor: 1, mobile: width <= 430
    });
    for (const route of routes) {
      pageErrors.length = 0;
      await navigateAndWait(`http://127.0.0.1:${port}${route}`);
      const page = await client.evaluate(`(() => {
        const visible = (el) => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
        const controls = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')];
        const unlabeledControls = controls.filter(el => !el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby'));
        const missingImageAlt = [...document.images].filter(img => !img.hasAttribute('alt'));
        const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
        const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
        return {
          title: document.title,
          width: innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body?.scrollWidth || 0,
          hasMain: !!document.querySelector('main'),
          h1Count: document.querySelectorAll('h1').length,
          formId: document.querySelector('#tool-form, #pay-form')?.id || null,
          unlabeledControls: unlabeledControls.map(el => el.id || el.name || el.type),
          missingImageAlt: missingImageAlt.map(img => img.src),
          duplicateIds,
          reducedMotion: getComputedStyle(document.documentElement).scrollBehavior,
          hasVisibleSubmit: visible(document.querySelector('button[type="submit"]'))
        };
      })()`);
      const record = { width, route, ...page, errors: [...pageErrors] };
      testResults.push(record);
      if (!page.title) failures.push(`${route} at ${width}px: missing document title.`);
      if (!page.hasMain) failures.push(`${route} at ${width}px: missing main landmark.`);
      if (page.h1Count !== 1) failures.push(`${route} at ${width}px: expected exactly one H1, found ${page.h1Count}.`);
      if (page.documentWidth > page.width + 1 || page.bodyWidth > page.width + 1) failures.push(`${route} at ${width}px: horizontal overflow (${page.documentWidth}px document, ${page.bodyWidth}px body).`);
      if (page.unlabeledControls.length) failures.push(`${route} at ${width}px: unlabeled controls: ${page.unlabeledControls.join(', ')}.`);
      if (page.missingImageAlt.length) failures.push(`${route} at ${width}px: image(s) without alt attribute: ${page.missingImageAlt.length}.`);
      if (page.duplicateIds.length) failures.push(`${route} at ${width}px: duplicate IDs: ${page.duplicateIds.join(', ')}.`);
      if (page.reducedMotion !== 'auto') failures.push(`${route} at ${width}px: reduced-motion preference was not honoured (scroll-behavior ${page.reducedMotion}).`);
      if (pageErrors.length) failures.push(`${route} at ${width}px: browser errors: ${pageErrors.join(' | ')}`);

      // Exercise each calculator's primary action once at desktop width.
      if (width === 1440 && route !== '/') {
        const interaction = await client.evaluate(`(() => {
          const form = document.querySelector('#tool-form, #pay-form');
          if (!form) return { submitted: false, reason: 'calculator form not found' };
          form.requestSubmit();
          return { submitted: true, toolForm: form.id === 'tool-form' };
        })()`);
        await sleep(120);
        const resultState = await client.evaluate(`(() => ({
          placeholderHidden: document.querySelector('#tool-placeholder')?.hidden ?? null,
          resultHidden: document.querySelector('#tool-result-content, #results-content')?.hidden ?? null,
          resultText: (document.querySelector('#tool-result-content, #results-content')?.innerText || '').slice(0, 160)
        }))()`);
        if (!interaction.submitted) failures.push(`${route}: ${interaction.reason}.`);
        if (resultState.resultHidden === true) failures.push(`${route}: calculator submit did not reveal its results panel.`);
        const browserErrs = [...pageErrors];
        if (browserErrs.length) failures.push(`${route}: calculator interaction browser errors: ${browserErrs.join(' | ')}`);
        record.interaction = { ...interaction, ...resultState };
      }
    }
  }

  // Check computed text contrast on real rendered calculator and homepage elements.
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await navigateAndWait(`http://127.0.0.1:${port}/salary-calculator-australia/`);
  await client.evaluate(`document.querySelector('#pay-form')?.requestSubmit()`);
  await sleep(100);
  const contrastSamples = await client.evaluate(`(() => {
    const luminance = (rgb) => {
      const [r,g,b] = rgb.match(/[\\d.]+/g).slice(0,3).map(Number).map(v => v / 255);
      const f = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
      return .2126*f(r)+.7152*f(g)+.0722*f(b);
    };
    const ratio = (a,b) => { const vals=[luminance(a),luminance(b)].sort((x,y)=>y-x); return (vals[0]+.05)/(vals[1]+.05); };
    const opaqueBackground = (el) => {
      let node=el;
      while(node){
        const bg=getComputedStyle(node).backgroundColor;
        const alpha=Number(bg.match(/rgba?\\([^)]*,\\s*([\\d.]+)\\s*\\)/)?.[1] ?? 1);
        if(bg !== 'rgba(0, 0, 0, 0)' && alpha > .01) return bg;
        node=node.parentElement;
      }
      return 'rgb(246, 248, 248)';
    };
    const selectors=['.field small','.helper','.input-prefix','.segmented span','.kpi span','.bar-title','.bar-legend span','.period span','.result-notes','.result-message','.page-review-meta','.tool-field small','.tool-page-intro .breadcrumbs','.tool-page-intro .breadcrumbs a'];
    const samples=[];
    for(const selector of selectors){
      for(const el of document.querySelectorAll(selector)){
        if(el.getClientRects().length===0) continue;
        const fg=getComputedStyle(el).color;
        const bg=opaqueBackground(el);
        const value=ratio(fg,bg);
        samples.push({selector,foreground:fg,background:bg,ratio:Number(value.toFixed(2)),text:(el.textContent||'').trim().slice(0,50)});
      }
    }
    return samples;
  })()`);
  for (const sample of contrastSamples) {
    if (sample.ratio < 4.5) failures.push(`Contrast below 4.5:1 for ${sample.selector}: ${sample.ratio}:1 (${sample.foreground} on ${sample.background}).`);
  }

  const overflowCount = testResults.filter((item) => item.documentWidth > item.width + 1 || item.bodyWidth > item.width + 1).length;
  const pagesChecked = new Set(testResults.map((item) => item.route)).size;
  console.log(`Chromium: ${versionCheck.stdout.trim()}`);
  console.log(`Responsive smoke checks: ${testResults.length} page/viewport combinations (${pagesChecked} routes × ${widths.length} widths).`);
  console.log(`Horizontal overflow cases: ${overflowCount}.`);
  console.log(`Contrast samples checked: ${contrastSamples.length}; failures: ${contrastSamples.filter((sample) => sample.ratio < 4.5).length}.`);
  const interactions = testResults.filter((item) => item.interaction);
  console.log(`Calculator interactions exercised: ${interactions.length}/${routes.length - 1}.`);
  if (failures.length) {
    console.error(`Browser smoke test failed (${failures.length} issue(s)):`);
    for (const failure of failures) console.error(`- ${failure}`);
    process.exitCode = 1;
  } else {
    console.log('Browser smoke test passed: routes rendered, no horizontal overflow, calculator forms submitted, accessible labels/landmarks present, reduced motion honoured, and sampled text contrast >= 4.5:1.');
  }
} finally {
  try { ws?.close(); } catch { /* Ignore shutdown errors. */ }
  try { chrome?.kill('SIGTERM'); } catch { /* Ignore shutdown errors. */ }
  try { await new Promise((resolvePromise) => server.close(resolvePromise)); } catch { /* Ignore if not listening. */ }
  if (tempProfile) await rm(tempProfile, { recursive: true, force: true });
}
