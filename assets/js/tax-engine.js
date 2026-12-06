/*
 * Aussie Calculator — Australian resident salary estimate engine.
 * Tax rules in this file are isolated so financial-year updates stay in one place.
 * Model: full-year Australian tax resident, 2026–27 income year.
 */

export const TAX_YEAR = '2026–27';
export const SUPER_GUARANTEE_RATE = 0.12;
export const SUPER_MAX_CONTRIBUTION_BASE = 270830;

export const RESIDENT_TAX_BRACKETS_2026_27 = [
  { threshold: 0, rate: 0, baseTax: 0 },
  { threshold: 18200, rate: 0.15, baseTax: 0 },
  { threshold: 45000, rate: 0.30, baseTax: 4020 },
  { threshold: 135000, rate: 0.37, baseTax: 31020 },
  { threshold: 190000, rate: 0.45, baseTax: 51370 }
];

export const HELP_THRESHOLDS_2026_27 = {
  first: 69528,
  second: 129717,
  third: 186050,
  secondBaseRepayment: 9028
};

export const MLS_THRESHOLDS_2026_27 = {
  single: [105000, 123000, 164000],
  family: [210000, 246000, 328000],
  extraChildFromSecond: 1500
};

// 2026–27 single low-income Medicare levy shade-in thresholds, reflected in
// the ATO Taxation Administration (Withholding Schedules) Instrument 2026.
// Family thresholds, SAPTO and personal exemptions require separate assessment.
export const MEDICARE_LOW_INCOME_2026_27 = { year: '2026–27', lower: 28011, upper: 35013 };

export function clampNumber(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

export function incomeTaxBeforeOffsets(taxableIncome) {
  const income = clampNumber(taxableIncome);
  if (income <= 18200) return 0;
  if (income <= 45000) return (income - 18200) * 0.15;
  if (income <= 135000) return 4020 + (income - 45000) * 0.30;
  if (income <= 190000) return 31020 + (income - 135000) * 0.37;
  return 51370 + (income - 190000) * 0.45;
}

export function lowIncomeTaxOffset(taxableIncome) {
  const income = clampNumber(taxableIncome);
  if (income <= 37500) return 700;
  if (income <= 45000) return Math.max(0, 700 - (income - 37500) * 0.05);
  if (income <= 66667) return Math.max(0, 325 - (income - 45000) * 0.015);
  return 0;
}

export function helpRepayment(repaymentIncome) {
  const income = clampNumber(repaymentIncome);
  const t = HELP_THRESHOLDS_2026_27;
  if (income <= t.first) return 0;
  if (income <= t.second) return (income - t.first) * 0.15;
  if (income <= t.third) return t.secondBaseRepayment + (income - t.second) * 0.17;
  return income * 0.10;
}

export function medicareLevy(taxableIncome, mode = 'standard', customAmount = 0, family = {}) {
  const income = clampNumber(taxableIncome);
  if (mode === 'exempt') return 0;
  if (mode === 'custom') return clampNumber(customAmount);
  // Apply the 2026–27 ATO single low-income shade-in thresholds. Family
  // thresholds, SAPTO, exemptions and special circumstances need separate assessment.
  const { lower, upper } = MEDICARE_LOW_INCOME_2026_27;
  if (income <= lower) return 0;
  if (income < upper) return Math.min(income * 0.02, (income - lower) * 0.10);
  return income * 0.02;
}

export function medicareLevySurcharge({
  include = false,
  family = false,
  hasAppropriateHospitalCover = false,
  // Backwards-compatible aliases used by earlier versions of this site.
  personalMlsIncome = 0,
  familyMlsIncome = 0,
  // ATO MLS tier test income and surcharge calculation base are not identical.
  personalThresholdIncome = personalMlsIncome,
  familyThresholdIncome = familyMlsIncome,
  personalSurchargeBaseIncome = personalMlsIncome,
  dependentChildren = 0
} = {}) {
  if (!include || hasAppropriateHospitalCover) return { amount: 0, rate: 0, tier: 'Not applied', testedIncome: 0, surchargeBaseIncome: 0 };

  const thresholdIncome = clampNumber(personalThresholdIncome);
  const householdThresholdIncome = clampNumber(familyThresholdIncome);
  const surchargeBaseIncome = clampNumber(personalSurchargeBaseIncome);
  const childAddition = Math.max(0, Math.floor(clampNumber(dependentChildren)) - 1) * MLS_THRESHOLDS_2026_27.extraChildFromSecond;
  const bands = family ? MLS_THRESHOLDS_2026_27.family : MLS_THRESHOLDS_2026_27.single;
  const thresholds = bands.map(value => value + (family ? childAddition : 0));
  const testedIncome = family ? householdThresholdIncome : thresholdIncome;
  let rate = 0;
  let tier = 'Base tier';
  if (testedIncome > thresholds[2]) { rate = 0.015; tier = 'Tier 3'; }
  else if (testedIncome > thresholds[1]) { rate = 0.0125; tier = 'Tier 2'; }
  else if (testedIncome > thresholds[0]) { rate = 0.01; tier = 'Tier 1'; }
  return {
    amount: surchargeBaseIncome * rate,
    rate,
    tier,
    testedIncome,
    surchargeBaseIncome
  };
}

function finiteNonNegative(value, label, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new Error(`${label} must be a valid non-negative number.`);
  return number;
}

function boundedNumber(value, label, min, max, fallback) {
  const number = finiteNonNegative(value, label, fallback);
  if (number < min || number > max) throw new Error(`${label} must be between ${min} and ${max}.`);
  return number;
}

export function annualisePay(amount, frequency, hoursPerWeek = 38, daysPerWeek = 5) {
  const value = finiteNonNegative(amount, 'Pay amount');
  const hours = boundedNumber(hoursPerWeek, 'Hours per week', 1, 168, 38);
  const days = boundedNumber(daysPerWeek, 'Days per week', 1, 7, 5);
  const factors = {
    annual: 1,
    monthly: 12,
    fortnightly: 26,
    weekly: 52,
    daily: days * 52,
    hourly: hours * 52
  };
  if (!Object.hasOwn(factors, frequency)) throw new Error('Choose a supported pay frequency: annual, monthly, fortnightly, weekly, daily or hourly.');
  return value * factors[frequency];
}

export function payPeriods(annualAmount, hoursPerWeek = 38, daysPerWeek = 5) {
  const annual = finiteNonNegative(annualAmount, 'Annual amount');
  const hours = boundedNumber(hoursPerWeek, 'Hours per week', 1, 168, 38);
  const days = boundedNumber(daysPerWeek, 'Days per week', 1, 7, 5);
  return {
    annual,
    monthly: annual / 12,
    fortnightly: annual / 26,
    weekly: annual / 52,
    daily: annual / (days * 52),
    hourly: annual / (hours * 52)
  };
}

/**
 * Calculate an annualised estimate from a gross pay/package input.
 * additionalTaxableIncome is included in annual taxable income.
 * Salary sacrifice is deducted from cash pay and taxable income, then added
 * back to HELP and MLS income as a reportable super contribution estimate.
 */
export function calculateFromAnnualInput(inputAnnual, options = {}) {
  const enteredAnnual = finiteNonNegative(inputAnnual, 'Annual pay');
  const superRate = boundedNumber(options.superRate, 'Super rate', 0, 0.25, SUPER_GUARANTEE_RATE);
  const salaryIncludesSuper = Boolean(options.salaryIncludesSuper);
  const requestedSalarySacrifice = finiteNonNegative(options.salarySacrifice, 'Salary sacrifice');
  const workRelatedDeductions = finiteNonNegative(options.workRelatedDeductions, 'Work-related deductions');
  const otherDeductions = finiteNonNegative(options.otherDeductions, 'Other deductions');
  const membershipFees = finiteNonNegative(options.membershipFees, 'Union and membership fees');
  const bonus = finiteNonNegative(options.bonus, 'Bonus');
  const otherTaxableIncome = finiteNonNegative(options.otherTaxableIncome, 'Other taxable income');
  const helpOtherIncome = finiteNonNegative(options.helpOtherIncome, 'Other HELP repayment income');
  const mlsOtherIncome = finiteNonNegative(options.mlsOtherIncome, 'Other MLS threshold income');
  const mlsBaseOtherIncome = finiteNonNegative(options.mlsBaseOtherIncome, 'Other MLS surcharge base income');
  const hoursPerWeek = boundedNumber(options.hoursPerWeek, 'Hours per week', 1, 168, 38);
  const daysPerWeek = boundedNumber(options.daysPerWeek, 'Days per week', 1, 7, 5);

  const cappedPackage = SUPER_MAX_CONTRIBUTION_BASE * (1 + superRate);
  const baseSalary = salaryIncludesSuper ? (enteredAnnual <= cappedPackage ? enteredAnnual / (1 + superRate) : enteredAnnual - SUPER_MAX_CONTRIBUTION_BASE * superRate) : enteredAnnual;
  const employmentGross = baseSalary + bonus;
  const cashGross = employmentGross + otherTaxableIncome;
  if (requestedSalarySacrifice > employmentGross) throw new Error('Salary sacrifice cannot exceed gross employment pay.');
  const salarySacrifice = requestedSalarySacrifice;
  const cashBeforeTax = cashGross - salarySacrifice;
  const standardDeduction = Math.max(0, Math.min(1000, employmentGross) - workRelatedDeductions);
  const taxableIncome = Math.max(0, cashBeforeTax);
  const incomeTaxGross = incomeTaxBeforeOffsets(taxableIncome);
  const lito = lowIncomeTaxOffset(taxableIncome);
  const incomeTax = Math.max(0, incomeTaxGross - lito);
  const levy = medicareLevy(taxableIncome, options.medicareMode || 'standard', options.customMedicareLevy);

  // cashGross includes any salary-sacrificed amount, which counts for the MLS test.
  const personalMlsIncome = cashGross + mlsOtherIncome + mlsBaseOtherIncome;
  const personalSurchargeBaseIncome = taxableIncome + mlsBaseOtherIncome;
  const mlsResult = medicareLevySurcharge({
    include: Boolean(options.includeMls),
    family: Boolean(options.mlsFamily),
    hasAppropriateHospitalCover: Boolean(options.hasHospitalCover),
    personalMlsIncome,
    familyMlsIncome: personalMlsIncome + clampNumber(options.familyPartnerIncome),
    personalThresholdIncome: personalMlsIncome,
    familyThresholdIncome: personalMlsIncome + clampNumber(options.familyPartnerIncome),
    personalSurchargeBaseIncome,
    dependentChildren: options.dependentChildren ?? 0
  });

  const helpIncome = taxableIncome + salarySacrifice + helpOtherIncome;
  const help = options.hasHelpDebt ? helpRepayment(helpIncome) : 0;
  // Pay is not reduced by deductions: they only apply when the tax return is lodged.
  // Work out what those deductions could be worth at tax time, shown separately.
  const returnTaxable = Math.max(0, taxableIncome - workRelatedDeductions - standardDeduction - otherDeductions - membershipFees);
  const returnTax = Math.max(0, incomeTaxBeforeOffsets(returnTaxable) - lowIncomeTaxOffset(returnTaxable));
  const returnLevy = medicareLevy(returnTaxable, options.medicareMode || 'standard', options.customMedicareLevy);
  const returnMls = medicareLevySurcharge({
    include: Boolean(options.includeMls),
    family: Boolean(options.mlsFamily),
    hasAppropriateHospitalCover: Boolean(options.hasHospitalCover),
    personalMlsIncome: returnTaxable + salarySacrifice + mlsOtherIncome + mlsBaseOtherIncome,
    familyMlsIncome: returnTaxable + salarySacrifice + mlsOtherIncome + mlsBaseOtherIncome + clampNumber(options.familyPartnerIncome),
    personalThresholdIncome: returnTaxable + salarySacrifice + mlsOtherIncome + mlsBaseOtherIncome,
    familyThresholdIncome: returnTaxable + salarySacrifice + mlsOtherIncome + mlsBaseOtherIncome + clampNumber(options.familyPartnerIncome),
    personalSurchargeBaseIncome: returnTaxable + mlsBaseOtherIncome,
    dependentChildren: options.dependentChildren ?? 0
  }).amount;
  const returnHelp = options.hasHelpDebt ? helpRepayment(returnTaxable + salarySacrifice + helpOtherIncome) : 0;
  const taxTimeSaving = Math.max(0, (incomeTax + levy + mlsResult.amount + help) - (returnTax + returnLevy + returnMls + returnHelp));
  const takeHome = cashBeforeTax - incomeTax - levy - mlsResult.amount - help;
  const employerSuper = Math.min(Math.max(0, baseSalary + bonus), SUPER_MAX_CONTRIBUTION_BASE) * superRate;
  const totalSuper = employerSuper + salarySacrifice;
  const deductions = incomeTax + levy + mlsResult.amount + help + salarySacrifice;
  const effectiveRate = cashGross > 0 ? (incomeTax + levy + mlsResult.amount + help + salarySacrifice) / cashGross : 0;

  return {
    enteredAnnual,
    baseSalary,
    employmentGross,
    otherTaxableIncome,
    workRelatedDeductions,
    standardDeduction,
    otherDeductions,
    membershipFees,
    taxTimeSaving,
    cashGross,
    cashBeforeTax,
    taxableIncome,
    incomeTaxGross,
    lito,
    incomeTax,
    medicareLevy: levy,
    mls: mlsResult.amount,
    mlsRate: mlsResult.rate,
    mlsTier: mlsResult.tier,
    mlsIncome: personalMlsIncome,
    helpIncome,
    help,
    salarySacrifice,
    takeHome,
    employerSuper,
    totalSuper,
    deductions,
    effectiveRate,
    periods: payPeriods(takeHome, hoursPerWeek, daysPerWeek),
    grossPeriods: payPeriods(cashGross, hoursPerWeek, daysPerWeek),
    taxPeriods: payPeriods(incomeTax, hoursPerWeek, daysPerWeek),
    medicarePeriods: payPeriods(levy, hoursPerWeek, daysPerWeek),
    mlsPeriods: payPeriods(mlsResult.amount, hoursPerWeek, daysPerWeek),
    helpPeriods: payPeriods(help, hoursPerWeek, daysPerWeek),
    superPeriods: payPeriods(totalSuper, hoursPerWeek, daysPerWeek)
  };
}

export function findGrossForTargetNet(targetNetAnnual, options = {}) {
  const target = finiteNonNegative(targetNetAnnual, 'Target take-home pay');
  if (target <= 0) return calculateFromAnnualInput(0, options);
  let low = 0;
  let high = Math.max(100000, target * 3);
  for (let i = 0; i < 90; i += 1) {
    const mid = (low + high) / 2;
    const result = calculateFromAnnualInput(mid, options);
    if (result.takeHome < target) low = mid;
    else high = mid;
  }
  return calculateFromAnnualInput((low + high) / 2, options);
}

export function calculatePay(inputAmount, frequency, inputMode = 'gross', options = {}) {
  if (!['gross', 'net'].includes(inputMode)) throw new Error('Choose gross-to-net or net-to-gross mode.');
  const annualInput = annualisePay(inputAmount, frequency, options.hoursPerWeek ?? 38, options.daysPerWeek ?? 5);
  if (inputMode === 'net') return findGrossForTargetNet(annualInput, options);
  return calculateFromAnnualInput(annualInput, options);
}
