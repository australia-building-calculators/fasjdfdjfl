import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTool } from '../assets/js/calculator-engine.js';
import { calculateFromAnnualInput, calculatePay } from '../assets/js/tax-engine.js';

const row = (out, label) => out.rows.find((r) => r.label.startsWith(label)).value;

test('salary pay ignores deductions and reports the tax-time saving separately', () => {
  const r = calculateFromAnnualInput(80000);
  assert.equal(Math.round(r.takeHome), 63880);
  assert.equal(Math.round(r.taxTimeSaving), 320);
});

test('changing income below the old default does not raise an error', () => {
  for (const tool of ['income-tax', 'tax-refund']) {
    assert.doesNotThrow(() => calculateTool(tool, { income: 60000, withheld: 12000, 'standard-deduction': true, 'labour-income': '' }));
    assert.doesNotThrow(() => calculateTool(tool, { income: 60000, withheld: 12000, 'standard-deduction': true, 'labour-income': 90000 }));
  }
});

test('blank labour income means all income is from work', () => {
  const out = calculateTool('income-tax', { income: 80000, 'standard-deduction': true, 'labour-income': '' });
  assert.equal(row(out, 'Estimated taxable income'), 79000);
});

test('FTB Part A matches published income limits', () => {
  const partA = (young, older, income) => row(calculateTool('ftb', { 'children-young': young, 'children-older': older, 'family-income': income, care: 100 }), 'Estimated FTB Part A');
  assert.ok(partA(1, 0, 129500) > 0);
  assert.equal(partA(1, 0, 129700), 0);
  assert.ok(partA(2, 0, 136100) > 0);
  assert.equal(partA(2, 0, 136300), 0);
});

test('FTB Part B pays a single parent with a youngest child aged 5-12', () => {
  const out = calculateTool('ftb', { 'children-young': 1, 'family-income': 50000, care: 100, partb: true, 'family-type': 'single', youngest: '5to12' });
  assert.equal(row(out, 'Estimated FTB Part B'), 139.86);
});

test('FTB Part A stops at the Services Australia limits for larger families', () => {
  const partA = (young, older, income) => row(calculateTool('ftb', { 'children-young': young, 'children-older': older, 'family-income': income, care: 100 }), 'Estimated FTB Part A');
  assert.ok(partA(3, 0, 148400) > 0);
  assert.equal(partA(3, 0, 148600), 0);
  assert.ok(partA(3, 3, 228300) > 0);
  assert.equal(partA(3, 3, 228500), 0);
});

test('net-to-gross salary applies family MLS using solved gross income, not target net income', () => {
  const result = calculatePay(60000, 'annual', 'net', {
    includeMls: true,
    mlsFamily: true,
    familyPartnerIncome: 150000,
    dependentChildren: 0
  });
  assert.ok(result.cashGross > 75000);
  assert.equal(result.mlsRate, 0.01);
  assert.ok(Math.abs(result.mls - result.cashGross * 0.01) < 0.02);
});

test('tax refund estimate can include family Medicare Levy Surcharge', () => {
  const result = calculateTool('tax-refund', {
    income: 120000, deductions: 0, 'work-related-deductions': 0,
    'standard-deduction': false, withheld: 30000, offsets: 0,
    medicare: true, help: false, 'use-mls': true,
    'mls-type': 'family', 'partner-income': 100000,
    'mls-additions': 0, 'mls-children': 0
  });
  assert.equal(row(result, 'Medicare Levy Surcharge'), 1200);
});

test('tax refund standard deduction top-up compares actual work expenses without double counting', () => {
  const result = calculateTool('tax-refund', {
    income: 80000, deductions: 200, 'work-related-deductions': 300,
    'standard-deduction': true, 'labour-income': 80000,
    withheld: 20000, offsets: 0, medicare: false, help: false
  });
  assert.equal(row(result, 'Additional standard deduction top-up'), -700);
  assert.equal(row(result, 'Total work-related deduction'), -1000);
  assert.equal(row(result, 'Estimated taxable income'), 78800);
});

test('FTB Part B flags a mismatch between child-count bands and youngest-child age', () => {
  const result = calculateTool('ftb', {
    'children-young': 0, 'children-older': 1,
    'family-income': 50000, 'family-type': 'partnered',
    'primary-income': 50000, 'secondary-income': 10000,
    care: 100, youngest: '5to12', partb: true
  });
  assert.equal(row(result, 'Estimated FTB Part B per fortnight'), 0);
  assert.match(String(row(result, 'FTB Part B assessment')), /Check the child age inputs/i);
});

test('FTB couple: Part A uses both incomes and Part B uses the lower one, in either order', () => {
  const run = (mine, partner) => calculateTool('ftb', { 'children-young': 1, 'children-older': 0, 'family-income': 65000, 'family-type': 'partnered', 'primary-income': mine, 'secondary-income': partner, care: 100, youngest: '5to12', partb: true });
  assert.equal(run(85000, 20000).value.toFixed(2), '116.64');
  assert.equal(run(20000, 85000).value.toFixed(2), '116.64');
});

test('site source does not load analytics or send calculator values to tracking endpoints', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const sourceFiles = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const file = join(dir, name);
      if (statSync(file).isDirectory()) walk(file);
      else if (/\.(?:html|js)$/.test(file)) sourceFiles.push(file);
    }
  };
  walk('.');
  const source = sourceFiles.filter((file) => !file.startsWith('dist/'))
    .map((file) => readFileSync(file, 'utf8')).join('\n');
  assert.doesNotMatch(source, /googletagmanager\.com|google-analytics\.com|gtag\s*\(|dataLayer\.push|navigator\.sendBeacon|plausible\s*\(/i);
});

test('union and membership fees are claimed on top of the standard deduction', () => {
  for (const tool of ['income-tax', 'tax-refund']) {
    const out = calculateTool(tool, { income: 80000, withheld: 18000, 'standard-deduction': true, 'membership-fees': 600 });
    assert.equal(row(out, 'Additional standard deduction top-up'), -1000);
    assert.equal(row(out, 'Union and professional membership fees'), -600);
    assert.equal(row(out, 'Estimated taxable income'), 78400);
  }
});

test('salary tax-time saving includes membership fees without reducing the standard deduction', () => {
  const base = calculateFromAnnualInput(80000);
  const fees = calculateFromAnnualInput(80000, { membershipFees: 600 });
  assert.equal(fees.standardDeduction, 1000);
  assert.equal(fees.takeHome, base.takeHome);
  assert.ok(Math.abs(fees.taxTimeSaving - base.taxTimeSaving - 192) < 0.01);
});

test('FTB Part A stops at the published 2026-27 income limits, including larger families', () => {
  const partA = (young, older, income) => row(calculateTool('ftb', { 'children-young': young, 'children-older': older, 'family-type': 'single', 'family-income': income, care: 100, youngest: young ? 'under5' : '13to15' }), 'Estimated FTB Part A');
  for (const [young, older, limit] of [[1, 0, 129648], [2, 0, 136218], [0, 2, 140379], [3, 0, 148507], [0, 3, 167012], [3, 1, 175140], [3, 3, 228405]]) {
    assert.ok(partA(young, older, limit - 1) > 0, `${young}+${older} below limit`);
    assert.equal(partA(young, older, limit), 0, `${young}+${older} at limit`);
  }
});
