import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTool } from '../assets/js/calculator-engine.js';

const row = (out, label) => out.rows.find((item) => item.label.startsWith(label)).value;

const near = (actual, expected, tolerance = 0.02) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${actual} to be within ${tolerance} of ${expected}`);
};

test('income tax calculator estimates $16,120 tax and standard Medicare on $80,000', () => {
  const out = calculateTool('income-tax', { income: 80000, 'use-lito': true, 'use-medicare': true, 'use-mls': false });
  near(out.value, 16120);
  assert.equal(out.rows.at(-1).total, true);
});

test('income tax calculator can exclude Medicare and include a selected MLS tier', () => {
  const out = calculateTool('income-tax', { income: 117000, 'use-lito': true, 'use-medicare': false, 'use-mls': true, 'mls-type': 'single', 'family-income': 117000, 'mls-children': 0 });
  near(out.rows.find(x => x.label.startsWith('Medicare Levy Surcharge')).value, 1170);
});

test('PAYG estimate annualises the entered fortnightly pay', () => {
  const out = calculateTool('payg', { payment: 1800, frequency: 'fortnightly', threshold: true, lito: false, medicare: true });
  near(out.value, 211.3846153846);
  assert.match(out.summary, /not the exact ATO withholding-table result/i);
});

test('annual leave accrual uses ordinary weekly hours and subtracts leave taken', () => {
  const out = calculateTool('annual-leave', { hours: 38, 'service-years': 2, 'service-months': 0, 'leave-taken': 20, 'hourly-rate': 35, shiftworker: false, loading: 0 });
  near(out.value, 284);
  assert.equal(out.unit, 'hours');
});

test('business days exclude weekends and manually entered public holidays', () => {
  const out = calculateTool('business-days', { start: '2026-12-21', end: '2026-12-28', 'include-end': true, holidays: '2026-12-25\n2026-12-28' });
  assert.equal(out.value, 4);
  assert.equal(out.unit, 'number');
});

test('redundancy uses the NES weekly scale and includes 12 weeks at 10 years', () => {
  const fiveYears = calculateTool('redundancy', { service: 5.5, 'weekly-pay': 1500, 'small-business': false, 'employee-type': 'standard', notice: 0 });
  near(fiveYears.value, 15000);
  const tenYears = calculateTool('redundancy', { service: 10, 'weekly-pay': 1500, 'small-business': false, 'employee-type': 'standard', notice: 0 });
  near(tenYears.value, 18000);
});

test('tax refund calculator compares withholding with estimated liability', () => {
  const out = calculateTool('tax-refund', { income: 85000, deductions: 2500, withheld: 18000, offsets: 0, medicare: true, help: false });
  assert.equal(out.label, 'Estimated tax refund');
  near(out.value, 1080);
});

test('Family Tax Benefit calculator uses the published maximum Part A rate for one child aged 0–12', () => {
  const out = calculateTool('ftb', { 'children-young': 1, 'children-older': 0, 'family-income': 65000, care: 100, youngest: 'under5', partb: false });
  near(out.value, 235.48);
  assert.match(out.notes.join(' '), /income test reduces Part A/i);
});

test('CGT calculator applies available losses before the 50% discount and estimates extra tax', () => {
  const out = calculateTool('cgt', { proceeds: 150000, 'cost-base': 100000, losses: 0, 'other-gains': 0, income: 85000, discount: true });
  near(out.rows.find(x => x.label === 'Estimated taxable net capital gain').value, 25000);
  near(out.value, 8000);
});

test('Family Tax Benefit second income test reduces the amount remaining after the first test', () => {
  const out = calculateTool('ftb', { 'children-young': 3, 'children-older': 0, 'family-income': 130000, care: 100, youngest: 'under5', partb: false });
  near(out.rows.find(x => x.label === 'Part A before care adjustment').value, 212.95, 0.03); // annual rate = fortnightly x 365 / 14; matches the $148,507 published limit
});

test('Family Tax Benefit Part B is not estimated when no eligible children are entered', () => {
  const out = calculateTool('ftb', { 'children-young': 0, 'children-older': 0, 'family-income': 50000, care: 100, youngest: 'under5', partb: true });
  near(out.value, 0);
});

test('Business days rejects impossible calendar dates', () => {
  assert.throws(() => calculateTool('business-days', { start: '2026-02-31', end: '2026-03-01', 'include-end': true }), /valid calendar dates/i);
});

test('CGT treats a loss on the entered asset as an available capital loss', () => {
  const out = calculateTool('cgt', { proceeds: 80000, 'cost-base': 100000, losses: 0, 'other-gains': 30000, income: 85000, discount: true });
  near(out.rows.find(x => x.label === 'Capital loss from this asset').value, 20000);
  near(out.rows.find(x => x.label === 'Estimated taxable net capital gain').value, 5000);
});

test('PAYG does not apply LITO when the tax-free threshold is not claimed', () => {
  const out = calculateTool('payg', { payment: 2500, frequency: 'monthly', threshold: false, lito: true, medicare: false });
  near(out.rows.find(x => x.label === 'Estimated annual income tax').value, 4980);
});

test('PAYG HELP estimate adds reportable fringe benefits to repayment income', () => {
  const out = calculateTool('payg', { payment: 6666.6666666667, frequency: 'monthly', threshold: true, lito: false, medicare: false, help: true, 'help-fringe-benefits': 10000 });
  near(out.rows.find(x => x.label === 'HELP repayment income').value, 90000);
  near(out.rows.find(x => x.label === 'Estimated annual HELP repayment').value, 3070.8);
});

test('Tax refund HELP estimate includes repayment-income add-backs', () => {
  const out = calculateTool('tax-refund', { income: 80000, deductions: 0, 'work-related-deductions': 0, 'standard-deduction': false, withheld: 20000, offsets: 0, medicare: false, help: true, 'help-net-investment-loss': 10000 });
  near(out.rows.find(x => x.label === 'HELP repayment income').value, 90000);
  near(out.rows.find(x => x.label === 'Estimated HELP repayment').value, 3070.8);
});

test('FTB Part B gives the 5–12 single-parent maximum-rate estimate', () => {
  const out = calculateTool('ftb', { 'children-young': 1, 'children-older': 0, 'family-income': 65000, 'family-type': 'single', care: 100, youngest: '5to12', partb: true });
  near(out.rows.find(x => x.label === 'Estimated FTB Part B per fortnight').value, 139.86);
  assert.ok(out.rows.some(x => x.label.includes('Part B annual supplement maximum reference')));
});

test('FTB Part B couples can receive a positive estimate for a youngest child aged 5–12', () => {
  const out = calculateTool('ftb', { 'children-young': 1, 'children-older': 0, 'family-income': 85000, 'family-type': 'partnered', 'primary-income': 85000, 'secondary-income': 20000, care: 100, youngest: '5to12', partb: true });
  assert.ok(out.rows.find(x => x.label === 'Estimated FTB Part B per fortnight').value > 0);
});

test('Casual employees are not assigned NES annual leave accrual by this estimate', () => {
  const out = calculateTool('annual-leave', { hours: 38, casual: true, 'service-years': 5, 'service-months': 0, 'leave-taken': 0, 'hourly-rate': 35, shiftworker: false, loading: 0 });
  assert.equal(out.value, 0);
  assert.match(out.summary, /Casual employees generally do not accrue/i);
});

test('Over-45 employee with two years service receives one extra week of separate notice estimate', () => {
  const out = calculateTool('redundancy', { service: 5, 'weekly-pay': 1000, notice: 4, 'notice-over-45': true, 'small-business': false, 'employee-type': 'standard' });
  assert.equal(out.rows.find(x => x.label === 'NES redundancy weeks').value, '10 weeks');
  near(out.rows.find(x => x.label === 'Separate notice estimate').value, 5000);
});


test('FTB shared-care scale applies all official boundary bands', () => {
  const expected = new Map([[34,0],[35,25],[40,35],[47,49],[48,50],[52,50],[53,51],[60,65],[65,75],[66,100]]);
  for (const [care, share] of expected) {
    const out = calculateTool('ftb', {
      'children-young': 1, 'children-older': 0, 'family-income': 50000,
      care, youngest: 'under5', partb: true, 'family-type': 'single'
    });
    near(row(out, 'Weighted Part A shared-care percentage'), share);
  }
});

test('FTB applies separate care levels per child in youngest-to-oldest order', () => {
  const out = calculateTool('ftb', {
    'children-young': 1, 'children-older': 1, 'family-income': 50000,
    care: 100, 'care-by-child': '60, 30', youngest: 'under5',
    partb: true, 'family-type': 'single'
  });
  assert.equal(row(out, 'Child 1 care: 60% of time'), '65% shared-care entitlement');
  assert.equal(row(out, 'Child 2 care: 30% of time'), '0% shared-care entitlement');
  near(row(out, 'Youngest child shared-care entitlement'), 65);
});

test('FTB rejects an incorrect number of per-child care percentages', () => {
  assert.throws(() => calculateTool('ftb', {
    'children-young': 2, 'children-older': 0, 'family-income': 50000,
    care: 100, 'care-by-child': '60', youngest: 'under5', partb: true, 'family-type': 'single'
  }), /exactly 2 care percentages/i);
});

test('FTB rejects decimal child counts and an unsupported family type', () => {
  assert.throws(() => calculateTool('ftb', {
    'children-young': 1.5, 'children-older': 0, 'family-income': 50000,
    care: 100, youngest: 'under5', partb: true, 'family-type': 'single'
  }), /whole number/i);
  assert.throws(() => calculateTool('ftb', {
    'children-young': 1, 'children-older': 0, 'family-income': 50000,
    care: 100, youngest: 'under5', partb: true, 'family-type': 'other'
  }), /choose single-parent or partnered/i);
});

test('tax refund calculator rejects missing withholding and income fields', () => {
  assert.throws(() => calculateTool('tax-refund', { income: 80000 }), /enter withheld/i);
  assert.throws(() => calculateTool('tax-refund', { withheld: 12000 }), /enter income/i);
});
