import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../assets/css/styles.css', import.meta.url), 'utf8');

function luminance(hex) {
  const rgb = hex.replace('#', '').match(/.{2}/g).map((part) => parseInt(part, 16) / 255);
  const linear = rgb.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrastRatio(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

const accessibleTextRules = [
  ['field help and helper text', /\.field small, \.helper\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff', '#f6f8f8']],
  ['numeric input prefix', /\.input-prefix\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff']],
  ['segmented-control text', /\.segmented span\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#eff3f4']],
  ['checkbox helper text', /\.check-row small\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff']],
  ['KPI labels', /\.kpi span\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#fbfcfc']],
  ['chart title', /\.bar-title\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff']],
  ['chart legend', /\.bar-legend span\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff']],
  ['period labels', /\.period span\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#f7f9f9']],
  ['calculation notes', /\.result-notes\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff']],
  ['result message', /\.result-message\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff']],
  ['tool field help', /\.tool-field small\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#ffffff']],
  ['page review metadata', /\.page-review-meta\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#f6f8f8']],
  ['tool breadcrumbs', /\.tool-page-intro \.breadcrumbs\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#f6f8f8']],
  ['tool breadcrumb links', /\.tool-page-intro \.breadcrumbs a\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i, ['#f6f8f8']],
];

test('small text foreground colours meet WCAG AA contrast on their intended surfaces', () => {
  for (const [label, pattern, backgrounds] of accessibleTextRules) {
    const match = css.match(pattern);
    assert.ok(match, `Missing explicit accessible colour rule for ${label}.`);
    for (const background of backgrounds) {
      const ratio = contrastRatio(match[1], background);
      assert.ok(ratio >= 4.5, `${label} contrast is ${ratio.toFixed(2)}:1 on ${background}; expected at least 4.5:1.`);
    }
  }
});

test('small white brand mark text uses a teal background with AA contrast', () => {
  const rootTealDark = css.match(/--teal-dark:\s*(#[0-9a-f]{6})/i)?.[1];
  assert.ok(rootTealDark, 'Expected --teal-dark brand token.');
  assert.match(css, /\.brand-mark\s*\{[^}]*background:\s*var\(--teal-dark\)/i);
  assert.ok(contrastRatio('#ffffff', rootTealDark) >= 4.5);
});

test('reduced-motion and visible keyboard-focus treatments are present', () => {
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/i);
  assert.match(css, /:where\(a,button,input,select,textarea,\[role="button"\]\):focus-visible/i);
  assert.match(css, /\.tool-submit[^}]*min-height:\s*44px/i);
});
