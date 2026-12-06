// Engines for the HECS, salary sacrifice, pay comparison, 2027 tax cut and redundancy tax tools.
import { calculateFromAnnualInput, helpRepayment, incomeTaxBeforeOffsets, lowIncomeTaxOffset } from './tax-engine.js';

export const CONCESSIONAL_CAP_2026_27 = 32500;
export const REDUNDANCY_TAX_FREE_2026_27 = { base: 13598, perYear: 6801 };

const num = (v) => Math.max(0, Number(v) || 0);

// Indexation is applied before the year's repayments are credited. Income and thresholds are held flat.
export function hecsPayoff({ balance, income, voluntary = 0, indexation = 2.8 }) {
  let left = num(balance);
  const compulsory = helpRepayment(num(income));
  const rows = [];
  let paid = 0;
  for (let year = 1; left > 0.005 && year <= 60; year += 1) {
    const indexed = left * (num(indexation) / 100);
    const payment = Math.min(left + indexed, compulsory + num(voluntary));
    left = Math.max(0, left + indexed - payment);
    paid += payment;
    rows.push({ year, indexed, payment, left });
    if (payment === 0) break;
  }
  return { compulsory, rows, paid, cleared: left <= 0.005, years: left <= 0.005 ? rows.length : null };
}

export function salarySacrificeEstimate({ salary, sacrifice, help = false }) {
  const pay = num(salary);
  const amount = num(sacrifice);
  if (amount > pay) throw new Error('The amount to sacrifice cannot be more than your salary. Lower it and try again.');
  const before = calculateFromAnnualInput(pay, { hasHelpDebt: help });
  const after = calculateFromAnnualInput(pay, { hasHelpDebt: help, salarySacrifice: amount });
  const takeHomeDrop = before.takeHome - after.takeHome;
  const superTax = amount * 0.15;
  const addedToSuper = amount - superTax;
  const concessional = before.employerSuper + amount;
  return {
    before, after, amount, takeHomeDrop, superTax, addedToSuper,
    netBenefit: addedToSuper - takeHomeDrop,
    concessional,
    overCap: concessional > CONCESSIONAL_CAP_2026_27,
    division293: pay + before.employerSuper > 250000
  };
}

export function compareOffers({ a, b, aIncludesSuper = false, bIncludesSuper = false, help = false, mls = false }) {
  const first = calculateFromAnnualInput(num(a), { salaryIncludesSuper: aIncludesSuper, hasHelpDebt: help, includeMls: mls });
  const second = calculateFromAnnualInput(num(b), { salaryIncludesSuper: bIncludesSuper, hasHelpDebt: help, includeMls: mls });
  return { first, second, takeHomeDiff: second.takeHome - first.takeHome, superDiff: second.employerSuper - first.employerSuper };
}

// 2027–28: the 15% rate becomes 14% and a non-refundable offset of up to $250 applies to work income.
// Income tax only: 2027–28 Medicare levy thresholds are not modelled.
export function taxCut2027(income) {
  const pay = num(income);
  const now = Math.max(0, incomeTaxBeforeOffsets(pay) - lowIncomeTaxOffset(pay));
  const rateCut = Math.max(0, Math.min(pay, 45000) - 18200) * 0.01;
  const afterRate = Math.max(0, incomeTaxBeforeOffsets(pay) - rateCut - lowIncomeTaxOffset(pay));
  const wato = Math.min(250, afterRate);
  const next = afterRate - wato;
  return { now, next, rateSaving: now - afterRate, wato, saving: now - next };
}

export function redundancyTax({ payment, years }) {
  const total = num(payment);
  const complete = Math.floor(num(years));
  const limit = REDUNDANCY_TAX_FREE_2026_27.base + REDUNDANCY_TAX_FREE_2026_27.perYear * complete;
  return { limit, complete, taxFree: Math.min(total, limit), taxable: Math.max(0, total - limit) };
}
