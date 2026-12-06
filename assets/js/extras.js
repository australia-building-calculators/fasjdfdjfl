import { hecsPayoff, salarySacrificeEstimate, compareOffers, taxCut2027, redundancyTax, CONCESSIONAL_CAP_2026_27 } from './extras-engine.js';
import { calculateFromAnnualInput } from './tax-engine.js';

const money = (n) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(n);
const signed = (n) => `${n > 0.5 ? '+' : n < -0.5 ? '−' : ''}${money(Math.abs(n))}`;

const tools = {
  quickpay: (v) => {
    const r = calculateFromAnnualInput(v.salary, { hasHelpDebt: v.help });
    return { label: 'Estimated take-home per fortnight', value: money(r.periods.fortnightly), rows: [['Per week', money(r.periods.weekly)], ['Per month', money(r.periods.monthly)], ['Per year', money(r.takeHome)], ['Income tax and Medicare per year', money(r.incomeTax + r.medicareLevy)]] };
  },
  hecs: (v) => {
    const r = hecsPayoff(v);
    const value = v.balance <= 0 ? 'No balance entered' : r.cleared ? `About ${r.years} year${r.years === 1 ? '' : 's'}` : 'Not cleared at this rate';
    return { label: 'Time to clear your loan', value, rows: [['Compulsory repayment this year', money(r.compulsory)], ['Per fortnight (spread over 26 pays)', money(r.compulsory / 26)], ['Total repaid over the period shown', money(r.paid)], ...r.rows.slice(0, 10).map((x) => [`Balance after year ${x.year}`, money(x.left)])], note: 'Assumes your income, the repayment thresholds and the indexation rate stay the same every year. All three will change.' };
  },
  sacrifice: (v) => {
    const r = salarySacrificeEstimate(v);
    const notes = [];
    if (r.overCap) notes.push(`Employer super plus sacrifice is above the ${money(CONCESSIONAL_CAP_2026_27)} concessional cap. Unused cap from earlier years may help; otherwise extra tax rules apply.`);
    if (r.division293) notes.push('Your income may attract Division 293 tax on contributions, which is not included here.');
    notes.push('Money in super is generally locked away until you meet a condition of release.');
    return { label: 'Estimated net benefit per year', value: signed(r.netBenefit), rows: [['Take-home pay now (year)', money(r.before.takeHome)], ['Take-home with sacrifice (year)', money(r.after.takeHome)], ['Take-home drop per fortnight', money(r.takeHomeDrop / 26)], ['Added to super after 15% tax', money(r.addedToSuper)], ['Total concessional contributions', money(r.concessional)]], note: notes.join(' ') };
  },
  compare: (v) => {
    const r = compareOffers(v);
    return { label: 'Difference in take-home per fortnight (B minus A)', value: signed(r.takeHomeDiff / 26), rows: [['Offer A take-home per year', money(r.first.takeHome)], ['Offer B take-home per year', money(r.second.takeHome)], ['Difference per year', signed(r.takeHomeDiff)], ['Offer A employer super', money(r.first.employerSuper)], ['Offer B employer super', money(r.second.employerSuper)], ['Super difference per year', signed(r.superDiff)], ...(v.mls ? [['Offer A Medicare levy surcharge', money(r.first.mls)], ['Offer B Medicare levy surcharge', money(r.second.mls)]] : [])], note: v.mls ? 'Surcharge uses the single thresholds and assumes no appropriate hospital cover all year. For family thresholds use the salary calculator.' : 'Medicare levy surcharge is not included. If you have no private hospital cover, tick the box above.' };
  },
  taxcut: (v) => {
    const r = taxCut2027(v.salary);
    return { label: 'Estimated income tax saving in 2027–28', value: money(r.saving), rows: [['Income tax 2026–27', money(r.now)], ['Income tax 2027–28', money(r.next)], ['From the 15% → 14% rate', money(r.rateSaving)], ['From the Working Australians Tax Offset', money(r.wato)], ['Saving per fortnight (averaged)', money(r.saving / 26)]], note: 'Compares income tax on the same taxable income, all from work. Medicare levy, deductions and loan repayments are left out.' };
  },
  redtax: (v) => {
    const r = redundancyTax(v);
    return { label: 'Estimated tax-free amount', value: money(r.taxFree), rows: [['Tax-free limit for your service', money(r.limit)], ['Complete years counted', String(r.complete)], ['Amount above the limit (taxed as a termination payment)', money(r.taxable)]], note: 'Applies only to a genuine redundancy. Age and other conditions apply. Unused leave is taxed separately.' };
  }
};

for (const form of document.querySelectorAll('form[data-extra]')) {
  const out = document.getElementById(`${form.id}-result`);
  const fields = [...form.querySelectorAll('input, select')];
  const params = new URLSearchParams(location.hash.slice(1));
  fields.forEach((el) => { if (params.has(el.name)) { if (el.type === 'checkbox') el.checked = params.get(el.name) === '1'; else el.value = params.get(el.name); } });
  const run = () => {
    const bad = fields.find((el) => !el.checkValidity());
    if (bad) { out.textContent = `Please check: ${bad.labels[0].textContent}`; return; }
    const v = Object.fromEntries(fields.map((el) => [el.name, el.type === 'checkbox' ? el.checked : Number(el.value)]));
    let r;
    try { r = tools[form.dataset.extra](v); } catch (error) { out.textContent = error.message; return; }
    const el = (tag, text, cls) => { const node = document.createElement(tag); if (text) node.textContent = text; if (cls) node.className = cls; return node; };
    const list = el('dl', '', 'x-rows');
    r.rows.forEach(([k, val]) => { const row = el('div'); row.append(el('dt', k), el('dd', val)); list.append(row); });
    out.replaceChildren(el('span', r.label, 'x-label'), el('strong', r.value, 'x-value'), list, ...(r.note ? [el('p', r.note, 'x-note')] : []));
  };
  form.addEventListener('input', run);
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  run();
}
