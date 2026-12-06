import test from 'node:test';
import assert from 'node:assert/strict';
import { hecsPayoff, salarySacrificeEstimate, compareOffers, taxCut2027, redundancyTax } from '../assets/js/extras-engine.js';
import { workingDays2027, HOLIDAYS_2027 } from '../content/holidays-2027.mjs';

test('HECS: repayment and payoff', () => {
  const r = hecsPayoff({ balance: 5000, income: 85000, indexation: 0 });
  assert.equal(r.compulsory.toFixed(2), '2320.80');
  assert.equal(r.years, 3);
  assert.equal(Math.round(r.paid), 5000);
  assert.equal(hecsPayoff({ balance: 10000, income: 50000 }).cleared, false);
});
test('salary sacrifice at the 30% rate', () => {
  const r = salarySacrificeEstimate({ salary: 90000, sacrifice: 5000 });
  assert.equal(Math.round(r.takeHomeDrop), 3400);
  assert.equal(r.netBenefit.toFixed(0), '850');
  assert.equal(r.overCap, false);
  assert.equal(salarySacrificeEstimate({ salary: 200000, sacrifice: 10000 }).overCap, true);
});
test('offer comparison treats super-inclusive packages differently', () => {
  assert.ok(compareOffers({ a: 90000, b: 90000, bIncludesSuper: true }).takeHomeDiff < 0);
});
test('2027–28 saving: rate cut and capped offset', () => {
  const r = taxCut2027(80000);
  assert.equal(Math.round(r.rateSaving), 268);
  assert.equal(r.wato, 250);
  assert.equal(taxCut2027(18000).saving, 0);
});
test('redundancy tax-free limit for 2026–27', () => {
  assert.equal(redundancyTax({ payment: 100000, years: 5.8 }).limit, 13598 + 5 * 6801);
  assert.equal(redundancyTax({ payment: 1000, years: 0 }).taxable, 0);
});
test('2027 holiday lists are weekdays without duplicates', () => {
  for (const [code, state] of Object.entries(HOLIDAYS_2027)) {
    const dates = state.days.map(([d]) => d);
    assert.equal(new Set(dates).size, dates.length, code);
    for (const d of dates) assert.notEqual(new Date(`2027-${d}T00:00:00Z`).getUTCDay() % 6, 0, `${code} ${d}`);
    assert.equal(workingDays2027(code).weekdays - workingDays2027(code).working, dates.length);
  }
});

test('salary sacrifice above salary is rejected, not silently reduced', () => {
  assert.throws(() => salarySacrificeEstimate({ salary: 50000, sacrifice: 60000 }), /cannot be more than your salary/);
});

test('pay comparison can include the Medicare levy surcharge', () => {
  const off = compareOffers({ a: 100000, b: 130000 });
  const on = compareOffers({ a: 100000, b: 130000, mls: true });
  assert.equal(off.second.mls, 0);
  assert.ok(on.second.mls > 0);
  assert.ok(on.takeHomeDiff < off.takeHomeDiff);
});
