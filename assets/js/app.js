import {
  TAX_YEAR,
  SUPER_GUARANTEE_RATE,
  calculatePay,
  annualisePay,
  payPeriods,
  clampNumber
} from './tax-engine.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyWhole = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 2 });

const form = $('#pay-form');
const input = $('#pay-amount');
const frequency = $('#pay-frequency');
const inputMode = $('#input-mode');
const output = $('#results');
let lastResult = null;
let lastOptions = null;
let calculationTimer = null;

function valueOf(id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  if (el.type === 'checkbox') return el.checked;
  return el.value;
}

function numOf(id, fallback = 0) {
  const value = Number(valueOf(id));
  return Number.isFinite(value) ? Math.max(0, value) : fallback;
}

function formatMoney(value) {
  return money.format(Number.isFinite(value) ? value : 0);
}

function formatPct(value) {
  return `${(Math.max(0, value) * 100).toFixed(1)}%`;
}

function getOptions() {
  const hasHelpDebt = valueOf('has-help') === true;
  const includeMls = valueOf('include-mls') === true;
  const mlsFamily = valueOf('mls-family') === 'family';
  const hasHospitalCover = false; // The MLS opt-in checkbox means the user has no appropriate hospital cover.
  const salaryIncludesSuper = valueOf('salary-includes-super') === true;
  const medicareMode = valueOf('medicare-mode') || 'standard';
  const salarySacrifice = valueOf('include-sacrifice') ? numOf('salary-sacrifice') : 0;
  const workRelatedDeductions = numOf('work-related-deductions');
  const otherDeductions = numOf('other-deductions');
  const membershipFees = numOf('membership-fees');

  return {
    hoursPerWeek: numOf('hours-week', 38),
    daysPerWeek: numOf('days-week', 5),
    salaryIncludesSuper,
    superRate: numOf('super-rate', SUPER_GUARANTEE_RATE * 100) / 100,
    salarySacrifice,
    workRelatedDeductions,
    otherDeductions,
    membershipFees,
    bonus: numOf('bonus'),
    otherTaxableIncome: numOf('other-income'),
    hasHelpDebt,
    helpOtherIncome: numOf('help-extra'),
    includeMls,
    mlsFamily,
    hasHospitalCover,
    mlsOtherIncome: numOf('mls-extra'),
    mlsBaseOtherIncome: numOf('mls-base-extra'),
    familyPartnerIncome: mlsFamily ? numOf('family-income') : 0,
    dependentChildren: numOf('dependent-children'),
    medicareMode,
    customMedicareLevy: numOf('custom-medicare')
  };
}

function selectedFrequencyLabel() {
  return frequency.options[frequency.selectedIndex].text;
}

function fieldRow(label, amount, className = '') {
  return `<div class="breakdown-row ${className}"><span>${label}</span><strong>${formatMoney(amount)}</strong></div>`;
}

function createResultRows(result, freq) {
  const per = (key) => result[key][freq];
  return [
    fieldRow('Gross pay', per('grossPeriods')),
    fieldRow('Income tax after LITO', -per('taxPeriods')),
    fieldRow('Medicare levy', -per('medicarePeriods')),
    fieldRow('Medicare Levy Surcharge', -per('mlsPeriods')),
    fieldRow('HELP / student loan', -per('helpPeriods')),
    fieldRow('Salary sacrifice to super', -result.salarySacrifice / ({ annual: 1, monthly: 12, fortnightly: 26, weekly: 52, daily: numOf('days-week', 5) * 52, hourly: numOf('hours-week', 38) * 52 }[freq] || 1)),
    fieldRow('Estimated take-home pay', per('periods'), 'total-row')
  ].join('');
}

function updateBars(result) {
  const gross = Math.max(result.cashGross, 1);
  const parts = [
    ['bar-tax', result.incomeTax],
    ['bar-medicare', result.medicareLevy],
    ['bar-mls', result.mls],
    ['bar-help', result.help],
    ['bar-net', result.takeHome]
  ];
  parts.forEach(([id, amount]) => {
    const el = document.getElementById(id);
    if (el) el.style.width = `${Math.max(0, Math.min(100, (amount / gross) * 100))}%`;
  });
  $('#bar-salary-sacrifice').style.width = `${Math.max(0, Math.min(100, (result.salarySacrifice / gross) * 100))}%`;
}

function renderResult(result) {
  const freq = frequency.value;
  const periods = result.periods;
  lastResult = result;
  lastOptions = getOptions();

  $('#take-home-main').textContent = formatMoney(periods[freq]);
  $('#take-home-label').textContent = `Estimated take-home · ${selectedFrequencyLabel().toLowerCase()}`;
  $('#annual-take-home').textContent = formatMoney(result.takeHome);
  $('#annual-gross').textContent = formatMoney(result.cashGross);
  $('#annual-tax').textContent = formatMoney(result.incomeTax);
  $('#annual-super').textContent = formatMoney(result.employerSuper);
  $('#effective-rate').textContent = formatPct(result.effectiveRate);
  $('#taxable-income').textContent = formatMoney(result.taxableIncome);
  $('#lito-value').textContent = formatMoney(result.lito);
  $('#help-value').textContent = formatMoney(result.help);
  $('#mls-value').textContent = formatMoney(result.mls);
  $('#medicare-value').textContent = formatMoney(result.medicareLevy);
  $('#super-value').textContent = formatMoney(result.totalSuper);
  $('#result-table').innerHTML = createResultRows(result, freq);

  const rows = ['annual', 'monthly', 'fortnightly', 'weekly', 'daily', 'hourly'];
  rows.forEach((period) => {
    const target = document.querySelector(`[data-period="${period}"]`);
    if (target) target.textContent = formatMoney(periods[period]);
  });
  updateBars(result);

  const notes = [];
  if (valueOf('medicare-mode') === 'standard') {
    notes.push('The 2026–27 estimate uses the ATO single low-income Medicare levy shade-in points ($28,011 lower / $35,013 upper). Family thresholds, SAPTO, exemptions and special circumstances are not fully assessed.');
  }
  if (valueOf('include-mls') && result.mls === 0) {
    notes.push('No Medicare Levy Surcharge was estimated because the entered income is within the selected base tier.');
  }
  if (valueOf('has-help') && result.help > 0) {
    notes.push('HELP is estimated using the 2026–27 marginal repayment bands and the repayment income inputs supplied.');
  }
  if (valueOf('salary-includes-super')) {
    notes.push('Your entered package was treated as including employer super at the selected rate.');
  }
  if (result.taxTimeSaving > 0) {
    notes.push(`Not included in your pay: deductions of ${formatMoney(result.standardDeduction + result.workRelatedDeductions + result.otherDeductions + result.membershipFees)} (including the standard deduction) could lower your tax by about ${formatMoney(result.taxTimeSaving)} when you lodge your 2026–27 return. Eligibility conditions apply.`);
  }
  if (inputMode.value === 'net') {
    notes.push('The gross pay figure is solved backwards to reach your target take-home pay. The family MLS threshold test uses the solved gross-income estimate and the partner income you entered, not the target net amount.');
  }
  notes.push('This is an annualised estimate, not an exact ATO PAYG withholding schedule or a tax assessment.');
  $('#result-notes').innerHTML = notes.map((note) => `<li>${note}</li>`).join('');
  $('#results').classList.add('has-results');
  $('#results-empty').hidden = true;
  $('#results-content').hidden = false;
  $('#result-tax-year').textContent = `${TAX_YEAR} estimate`;
  $('#gross-solved').hidden = inputMode.value !== 'net';
  $('#gross-solved-value').textContent = formatMoney(result.cashGross);
  $('#result-message').textContent = inputMode.value === 'net'
    ? 'Estimated gross pay needed to reach your target net amount.'
    : 'Change any input to refresh your estimate.';
}

function recalculate() {
  const invalid = [...form.querySelectorAll('input, select, textarea')].find((el) =>
    !el.disabled && !el.closest('[hidden]') && !el.checkValidity()
  );
  if (invalid) {
    lastResult = null;
    $('#results-empty').hidden = false;
    $('#results-content').hidden = true;
    $('#results-empty').setAttribute('role', 'alert');
    $('#results-empty').textContent = `Please enter a valid value for ${invalid.labels?.[0]?.textContent || invalid.id || 'the highlighted field'}.`;
    invalid.setAttribute('aria-invalid', 'true');
    return;
  }
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
  const amount = Number(input.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    lastResult = null;
    $('#results-empty').hidden = false;
    $('#results-content').hidden = true;
    $('#results-empty').removeAttribute('role');
    $('#results-empty').textContent = 'Enter an amount above to see your estimated take-home pay.';
    return;
  }
  try {
    const options = getOptions();
    const result = calculatePay(amount, frequency.value, inputMode.value, options);
    $('#results-empty').removeAttribute('role');
    renderResult(result);
  } catch (error) {
    lastResult = null;
    $('#results-empty').hidden = false;
    $('#results-content').hidden = true;
    $('#results-empty').setAttribute('role', 'alert');
    $('#results-empty').textContent = error.message || 'Please check your inputs and try again.';
  }
}

function scheduleCalculation() {
  window.clearTimeout(calculationTimer);
  calculationTimer = window.setTimeout(recalculate, 80);
}

function setConditionalFields() {
  $('#salary-sacrifice-wrap').hidden = !valueOf('include-sacrifice');
  $('#help-extra-wrap').hidden = !valueOf('has-help');
  $('#mls-options').hidden = !valueOf('include-mls');
  $('#family-income-wrap').hidden = valueOf('mls-family') !== 'family';
  $('#dependent-children-wrap').hidden = valueOf('mls-family') !== 'family';
  $('#custom-medicare-wrap').hidden = valueOf('medicare-mode') !== 'custom';
  $('#input-unit-prefix').textContent = inputMode.value === 'net' ? 'Target' : 'Gross';
  $('#pay-amount-label').textContent = inputMode.value === 'net' ? 'Take-home pay target' : 'Gross pay amount';
  $('#package-note').textContent = inputMode.value === 'net'
    ? 'The calculator works backwards from your target. You can still include super in the package if your target relates to a total package.'
    : 'Enter the amount before income tax. Choose whether employer super is already included in that figure.';
}

function resetForm() {
  form.reset();
  inputMode.value = form.querySelector('input[name="input-mode"]:checked')?.value || 'gross';
  $('#pay-amount').value = '85000';
  $('#pay-frequency').value = 'annual';
  $('#hours-week').value = '38';
  $('#days-week').value = '5';
  $('#super-rate').value = '12';
  $('#family-income').dataset.touched = '';
  setConditionalFields();
  recalculate();
}

function summaryText() {
  if (!lastResult) return '';
  const r = lastResult;
  return [
    `Aussie Calculator — ${TAX_YEAR} estimate`,
    `Estimated annual take-home pay: ${formatMoney(r.takeHome)}`,
    `Gross pay: ${formatMoney(r.cashGross)}`, 
    `Taxable income: ${formatMoney(r.taxableIncome)}`,
    `Income tax after LITO: ${formatMoney(r.incomeTax)}`,
    `Medicare levy: ${formatMoney(r.medicareLevy)}`,
    `Medicare Levy Surcharge: ${formatMoney(r.mls)}`,
    `HELP repayment: ${formatMoney(r.help)}`,
    `Employer super estimate: ${formatMoney(r.employerSuper)}`,
    'Estimate only. Check current ATO guidance for your circumstances.'
  ].join('\n');
}

async function copyResults() {
  const text = summaryText();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast('Results copied');
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.append(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    showToast('Results copied');
  }
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('visible'), 2200);
}

function shareResults() {
  const text = summaryText();
  if (!text) return;
  const url = window.aussieShareLink ? window.aussieShareLink() : location.href;
  if (navigator.share) {
    navigator.share({ title: 'My take-home pay estimate', text, url }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(`${text}\n${url}`).then(() => showToast('Results and link copied'), () => window.prompt('Copy this link', url));
  } else {
    window.prompt('Copy this link', url);
  }
}

function setAccordionBehavior() {
  $$('.faq-question').forEach((button) => {
    button.addEventListener('click', () => {
      const item = button.closest('.faq-item');
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      item.classList.toggle('open', !expanded);
    });
  });
}

function setMobileMenu() {
  const button = $('#menu-toggle');
  const nav = $('#main-nav');
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!open));
    nav.classList.toggle('open', !open);
  });
}

if (form) {
  form.querySelectorAll('input[name="input-mode"]').forEach((radio) => radio.addEventListener('change', (event) => {
    inputMode.value = event.target.value;
    setConditionalFields();
    scheduleCalculation();
  }));
  form.addEventListener('input', (event) => {
    if (event.target.id === 'family-income') event.target.dataset.touched = 'true';
    scheduleCalculation();
  });
  form.addEventListener('change', () => {
    setConditionalFields();
    scheduleCalculation();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const invalid = [...form.querySelectorAll('input, select, textarea')].find((el) => !el.disabled && !el.closest('[hidden]') && !el.checkValidity());
    if (invalid) invalid.reportValidity();
    recalculate();
    $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#reset-calculator').addEventListener('click', resetForm);
  $('#copy-results').addEventListener('click', copyResults);
  $('#share-results').addEventListener('click', shareResults);
  $('#print-results').addEventListener('click', () => window.print());
  setConditionalFields();
  recalculate();
}

setAccordionBehavior();
setMobileMenu();

// Update copyright year without a manual annual edit.
$$('[data-current-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
