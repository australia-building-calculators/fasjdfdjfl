import test from 'node:test';
import assert from 'node:assert/strict';
import {
  incomeTaxBeforeOffsets,
  lowIncomeTaxOffset,
  helpRepayment,
  calculateFromAnnualInput,
  calculatePay,
  medicareLevySurcharge,
  medicareLevy
} from '../assets/js/tax-engine.js';

const near = (actual, expected, tolerance = 0.02) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${actual} to be within ${tolerance} of ${expected}`);
};

test('2026–27 resident income tax brackets calculate correct progressive tax', () => {
  near(incomeTaxBeforeOffsets(18200), 0);
  near(incomeTaxBeforeOffsets(45000), 4020);
  near(incomeTaxBeforeOffsets(80000), 14520);
  near(incomeTaxBeforeOffsets(135000), 31020);
  near(incomeTaxBeforeOffsets(190000), 51370);
  near(incomeTaxBeforeOffsets(200000), 55870);
});

test('Low Income Tax Offset follows the published reduction bands', () => {
  near(lowIncomeTaxOffset(30000), 700);
  near(lowIncomeTaxOffset(45000), 325);
  near(lowIncomeTaxOffset(50000), 250);
  near(lowIncomeTaxOffset(66667), 0);
});

test('HELP repayments use 2026–27 marginal repayment bands', () => {
  near(helpRepayment(69528), 0);
  near(helpRepayment(100000), 4570.8);
  near(helpRepayment(150000), 12476.11);
  near(helpRepayment(200000), 20000);
});

test('standard $80,000 salary produces $63,880 after tax and standard Medicare levy', () => {
  const result = calculateFromAnnualInput(80000);
  near(result.incomeTax, 14520);
  near(result.medicareLevy, 1600);
  near(result.takeHome, 63880);
  near(result.employerSuper, 9600);
});

test('salary package including 12% super is separated into base pay and employer super', () => {
  const result = calculateFromAnnualInput(96000, { salaryIncludesSuper: true });
  near(result.baseSalary, 96000 / 1.12);
  near(result.employerSuper, 96000 - (96000 / 1.12));
});

test('salary sacrifice reduces cash and taxable pay but is added back for HELP income', () => {
  const result = calculateFromAnnualInput(90000, { salarySacrifice: 5000, hasHelpDebt: true });
  near(result.taxableIncome, 85000);
  near(result.helpIncome, 90000);
  near(result.salarySacrifice, 5000);
});

test('MLS applies correct 2026–27 single tier rates when selected', () => {
  const tierOne = medicareLevySurcharge({ include: true, personalMlsIncome: 117000, familyMlsIncome: 117000 });
  assert.equal(tierOne.rate, 0.01);
  near(tierOne.amount, 1170);
  const tierTwo = medicareLevySurcharge({ include: true, personalMlsIncome: 140000, familyMlsIncome: 140000 });
  assert.equal(tierTwo.rate, 0.0125);
});

test('weekly pay is annualised before tax and then shown by pay period', () => {
  const result = calculatePay(1000, 'weekly', 'gross');
  near(result.cashGross, 52000);
  near(result.periods.weekly, result.takeHome / 52);
});

test('net-to-gross solver finds gross pay for a target take-home amount', () => {
  const result = calculatePay(63880, 'annual', 'net');
  near(result.takeHome, 63880, 0.05);
  near(result.cashGross, 80000, 0.10);
});


test('2026–27 Medicare levy single low-income shade-in thresholds are applied', () => {
  near(medicareLevy(28011), 0);
  near(medicareLevy(30000), 198.90);
  near(medicareLevy(35013), 700.26);
  near(medicareLevy(40000), 800);
});


test('MLS uses the correct threshold test and surcharge base for the ATO 2026–27 example', () => {
  const result = medicareLevySurcharge({
    include: true,
    personalThresholdIncome: 117000,
    personalSurchargeBaseIncome: 117000
  });
  assert.equal(result.rate, 0.01);
  near(result.amount, 1170);
});

test('MLS threshold-only additions change the tier but not the surcharge base', () => {
  const result = medicareLevySurcharge({
    include: true,
    personalThresholdIncome: 120000,
    personalSurchargeBaseIncome: 100000
  });
  assert.equal(result.tier, 'Tier 1');
  near(result.amount, 1000);
});

test('Family MLS tier uses combined family threshold income while amount uses this taxpayer base', () => {
  const result = medicareLevySurcharge({
    include: true,
    family: true,
    personalThresholdIncome: 95000,
    familyThresholdIncome: 211000,
    personalSurchargeBaseIncome: 95000
  });
  assert.equal(result.tier, 'Tier 1');
  near(result.amount, 950);
});

test('pay annualisation supports annual, monthly, fortnightly, weekly, daily and hourly periods', async () => {
  const { annualisePay } = await import('../assets/js/tax-engine.js');
  near(annualisePay(100000, 'annual'), 100000);
  near(annualisePay(10000, 'monthly'), 120000);
  near(annualisePay(4000, 'fortnightly'), 104000);
  near(annualisePay(2000, 'weekly'), 104000);
  near(annualisePay(400, 'daily', 38, 5), 104000);
  near(annualisePay(50, 'hourly', 38, 5), 98800);
  assert.throws(() => annualisePay(1000, 'quarterly'), /supported pay frequency/i);
  assert.throws(() => annualisePay(-1, 'weekly'), /non-negative/i);
});

test('salary engine rejects negative input and salary sacrifice above employment gross', () => {
  assert.throws(() => calculateFromAnnualInput(-100), /non-negative/i);
  assert.throws(() => calculateFromAnnualInput(50000, { salarySacrifice: 60000 }), /cannot exceed gross employment pay/i);
});
