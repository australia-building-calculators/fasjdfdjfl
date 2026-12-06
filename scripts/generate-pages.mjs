// Generates the salary pages, pay tables, new calculators, working-days page, guides, home page,
// search index and sitemap. Run `npm run generate` after changing rates or content, then commit the output.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { calculateFromAnnualInput as calc } from '../assets/js/tax-engine.js';
import { compareOffers, hecsPayoff, salarySacrificeEstimate, taxCut2027 } from '../assets/js/extras-engine.js';
import { ARTICLES } from '../content/articles.mjs';
import { HOLIDAYS_2027, workingDays2027 } from '../content/holidays-2027.mjs';
import { page, money, esc, sources, UPDATED_ISO } from './layout.mjs';

const write = (file, html) => { mkdirSync(dirname(file) || '.', { recursive: true }); writeFileSync(file, html); };
const table = (head, rows, caption = '') => `<div class="table-wrap"><table class="data-table">${caption ? `<caption>${caption}</caption>` : ''}<thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const wrap = (inner) => `<section class="section"><div class="container narrow">${inner}</div></section>`;
const card = (inner) => `<article class="content-card prose">${inner}</article>`;
const tiles = (items) => `<div class="tile-grid">${items.map(([title, url, text]) => `<a class="tile" href="${url}"><strong>${title}</strong>${text ? `<span>${text}</span>` : ''}</a>`).join('')}</div>`;
const ATO_RATES = ['ATO – Tax rates for Australian residents', 'https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents'];
const ATO_HELP = ['ATO – Study and training loan repayment thresholds', 'https://www.ato.gov.au/tax-rates-and-codes/study-and-training-support-loans-rates-and-repayment-thresholds'];
const searchIndex = [];
const routes = [];
const add = (path, title, keywords = '') => { searchIndex.push([title, path, keywords]); routes.push(path); };

/* ---------- Salary after tax ---------- */
export const AMOUNTS = [45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000, 100000, 110000, 120000, 130000, 140000, 150000, 180000, 200000];
const salaryPath = (n) => `/salary/${n}-after-tax/`;
const marginal = (n) => (calc(n).takeHome - calc(n + 1000).takeHome + 1000) / 1000;
for (const [i, n] of AMOUNTS.entries()) {
  const r = calc(n), help = calc(n, { hasHelpDebt: true }), pack = calc(n, { salaryIncludesSuper: true }), raise = calc(n + 5000), cut = taxCut2027(n);
  const label = money(n), short = `${n / 1000}k`;
  const near = AMOUNTS.slice(Math.max(0, i - 2), i + 3);
  const path = salaryPath(n);
  const faqs = [
    [`How much is ${label} a year per fortnight after tax?`, `About ${money(r.periods.fortnightly)} a fortnight in 2026–27 for an Australian resident with no study loan, with the Medicare levy included.`],
    [`How much tax do I pay on ${label}?`, `Estimated income tax is ${money(r.incomeTax)} and the Medicare levy is ${money(r.medicareLevy)} for the 2026–27 year, before any deductions.`],
    [`What is ${label} with HECS-HELP?`, help.help > 0 ? `With a study loan the estimated repayment is ${money(help.help)} a year, leaving about ${money(help.takeHome)}.` : `At this salary alone there is no compulsory study loan repayment in 2026–27, because it is not above $69,528.`]
  ];
  write(`salary/${n}-after-tax/index.html`, page({
    path, title: `${label} After Tax in Australia 2026–27 (${short} Take-Home Pay)`,
    description: `${label} a year is about ${money(r.periods.fortnightly)} a fortnight after tax in 2026–27. See weekly and monthly pay, HECS, super and the 2027–28 change.`,
    crumbs: [['After-tax pay', '/salary/'], [`${label} after tax`, path]], h1: `${label} after tax in Australia (2026–27)`,
    intro: `On a ${label} salary, plus super, you take home about <strong>${money(r.takeHome)} a year</strong>, or <strong>${money(r.periods.fortnightly)} a fortnight</strong>.`,
    body: wrap(`<div class="stat-row">${[['Weekly', r.periods.weekly], ['Fortnightly', r.periods.fortnightly], ['Monthly', r.periods.monthly], ['Yearly', r.takeHome]].map(([k, v]) => `<div class="stat"><span>${k}</span><strong>${money(v)}</strong></div>`).join('')}</div>
<p><a class="btn" href="/salary-calculator-australia/#pay-amount=${n}">Adjust this for your situation</a></p>
${card(`<h2>Where the money goes</h2>${table(['', 'Year', 'Fortnight', 'With HELP (year)'], [['Gross salary', n, n / 26, n], ['Income tax after offsets', r.incomeTax, r.incomeTax / 26, help.incomeTax], ['Medicare levy', r.medicareLevy, r.medicareLevy / 26, help.medicareLevy], ['HELP repayment', 0, 0, help.help], ['Take-home pay', r.takeHome, r.takeHome / 26, help.takeHome]].map(([k, ...v]) => [k, ...v.map((x) => money(x))]))}
<p>Employer super at 12% adds about ${money(r.employerSuper)} to your fund. Your average tax and levy rate is ${((r.incomeTax + r.medicareLevy) / n * 100).toFixed(1)}%, and you keep about ${Math.round((1 - marginal(n)) * 100)}c of the next dollar you earn.</p>
<h2>If ${label} includes super</h2><p>When ${label} is a total package, the base salary is about ${money(pack.baseSalary)} and take-home is about ${money(pack.takeHome)}, which is ${money((r.takeHome - pack.takeHome) / 26)} less each fortnight. Check your offer letter for the words “plus super” or “including super”.</p>
<h2>What a $5,000 raise is worth</h2><p>Moving from ${label} to ${money(n + 5000)} adds about <strong>${money(raise.takeHome - r.takeHome)} a year</strong> (${money((raise.takeHome - r.takeHome) / 26)} a fortnight) to take-home pay.</p>
<h2>From 1 July 2027</h2><p>With the 14% rate and the Working Australians Tax Offset, income tax on ${label} of wages is estimated to be about ${money(cut.saving)} a year lower than in 2026–27.</p>
<h2>Compare nearby salaries</h2>${table(['Salary', 'Fortnightly take-home', 'Yearly take-home'], near.map((a) => [a === n ? `<strong>${money(a)}</strong>` : `<a href="${salaryPath(a)}">${money(a)}</a>`, money(calc(a).periods.fortnightly), money(calc(a).takeHome)]))}
<h2>Assumptions</h2><p>Full-year Australian resident, claiming the tax-free threshold, single Medicare settings, no deductions, no Medicare levy surcharge. Payslip withholding can differ by a few dollars because employers use ATO schedules.</p>${sources([ATO_RATES, ATO_HELP])}`)}`),
    faqs
  }));
  add(path, `${label} after tax`, `${short} after tax tax on ${n} take home salary`);
}
write('salary/index.html', page({
  path: '/salary/', title: 'After-Tax Pay by Salary 2026–27: $45k to $200k', description: 'Look up estimated take-home pay for common Australian salaries from $45,000 to $200,000, per week, fortnight, month and year.',
  crumbs: [['After-tax pay', '/salary/']], h1: 'After-tax pay by salary, 2026–27', intro: 'Pick a salary to see take-home pay, HECS, super and what a raise would add.',
  body: wrap(`${table(['Salary (plus super)', 'Weekly', 'Fortnightly', 'Monthly', 'Yearly'], AMOUNTS.map((n) => { const p = calc(n).periods; return [`<a href="${salaryPath(n)}">${money(n)}</a>`, money(p.weekly), money(p.fortnightly), money(p.monthly), money(p.annual)]; }))}<p class="x-note">Resident, no study loan or deductions, Medicare levy included. Not seeing your figure? <a href="/salary-calculator-australia/">Use the salary calculator</a>.</p>`)
}));
add('/salary/', 'After-tax pay by salary', 'take home table');

/* ---------- Pay tables ---------- */
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const periodTable = (title, id, factor, amounts) => `<h2 id="${id}">${title}</h2>${table(['Gross pay', 'Estimated tax and Medicare', 'Take-home'], amounts.map((g) => { const r = calc(g * factor); const t = (r.incomeTax + r.medicareLevy) / factor; return [money(g), money(t), money(g - t)]; }))}`;
write('pay-tables/index.html', page({
  path: '/pay-tables/', title: 'Weekly, Fortnightly & Monthly Pay After Tax 2026–27', description: 'Quick-reference estimates of tax and take-home pay for weekly, fortnightly and monthly gross pay in Australia for 2026–27.',
  crumbs: [['Pay tables', '/pay-tables/']], h1: 'Pay after tax: weekly, fortnightly and monthly', intro: 'A quick lookup for 2026–27. These are annualised estimates, <strong>not</strong> the official ATO withholding tables.',
  body: wrap(card(`<div class="note-box">Running payroll? Use the <a href="https://www.ato.gov.au/calculators-and-tools/tax-withheld-calculator" rel="noopener" target="_blank">ATO tax withheld calculator</a> or official tax tables.</div><p class="jump"><a href="#weekly">Weekly</a><a href="#fortnightly">Fortnightly</a><a href="#monthly">Monthly</a></p>
${periodTable('Weekly pay', 'weekly', 52, range(500, 3000, 100))}${periodTable('Fortnightly pay', 'fortnightly', 26, range(1000, 6000, 200))}${periodTable('Monthly pay', 'monthly', 12, range(2500, 12500, 500))}
<p>Assumes a resident claiming the tax-free threshold, with the same pay all year, no study loan and no surcharge.</p>${sources([ATO_RATES])}`))
}));
add('/pay-tables/', 'Weekly, fortnightly and monthly pay tables', 'tax table fortnightly weekly monthly');

/* ---------- Working days 2027 ---------- */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const states = Object.keys(HOLIDAYS_2027);
const total = Object.fromEntries(states.map((s) => [s, workingDays2027(s)]));
const dayName = (d) => { const x = new Date(`2027-${d}T00:00:00Z`); return `${WEEKDAY[x.getUTCDay()]} ${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`; };
write('working-days-2027/index.html', page({
  path: '/working-days-2027/', title: 'Working Days in 2027 Australia: by State and Month', description: 'How many working days are in 2027 in each Australian state and territory, month by month, with the weekday public holidays used.',
  crumbs: [['Working days 2027', '/working-days-2027/']], h1: 'Working days in 2027, by state', intro: `2027 has <strong>${total.nsw.weekdays} weekdays</strong>. After state-wide public holidays, most full-time workers have between ${Math.min(...states.map((s) => total[s].working))} and ${Math.max(...states.map((s) => total[s].working))} working days.`,
  body: wrap(card(`<h2>Yearly total</h2>${table(['State or territory', 'Weekday public holidays', 'Working days'], states.map((s) => [`<a href="#${s}">${HOLIDAYS_2027[s].name}</a>`, total[s].weekdays - total[s].working, total[s].working]))}
<h2>By month</h2>${table(['Month', ...states.map((s) => s.toUpperCase())], MONTHS.map((m, i) => [m, ...states.map((s) => total[s].months[i].working)]))}
<h2>Holidays subtracted</h2>${states.map((s) => `<details id="${s}"><summary>${HOLIDAYS_2027[s].name}</summary><ul>${HOLIDAYS_2027[s].days.slice().sort().map(([d, name]) => `<li>${dayName(d)}: ${name}</li>`).join('')}</ul>${HOLIDAYS_2027[s].note ? `<p>${HOLIDAYS_2027[s].note}</p>` : ''}</details>`).join('')}
<p>Weekend holidays are not listed because they do not change a Monday-to-Friday count. Awards, regional holidays and your roster can change your own figure. Counting a custom range? Use the <a href="/business-days-calculator/">business days calculator</a>.</p>${sources([['Fair Work Ombudsman – 2027 public holidays', 'https://www.fairwork.gov.au/employment-conditions/public-holidays/2027-public-holidays']])}`)),
  faqs: [['How many weekdays are in 2027?', `There are ${total.nsw.weekdays} Monday-to-Friday days in 2027 before public holidays.`], ['How many working days are in 2027 in NSW?', `About ${total.nsw.working} after state-wide public holidays that fall on weekdays.`], ['How many working days are in 2027 in Victoria?', `${total.vic.working} before the AFL Grand Final Friday holiday, whose date was not confirmed when this page was updated.`]]
}));
add('/working-days-2027/', 'Working days in 2027 by state', 'public holidays business days year nsw vic qld wa sa tas act nt');

/* ---------- New calculators ---------- */
const field = (name, label, value, attrs = '') => `<div class="field"><label for="x-${name}">${label}</label><div class="input-wrap"><input id="x-${name}" name="${name}" type="number" inputmode="decimal" min="0" max="10000000" step="any" required value="${value}" ${attrs}/></div></div>`;
const check = (name, label) => `<div class="check-row"><input id="x-${name}" name="${name}" type="checkbox"/><label for="x-${name}">${label}</label></div>`;
export const widget = (id, kind, fields) => `<div class="x-tool"><form class="panel form-panel" data-extra="${kind}" id="${id}" novalidate>${fields}</form><div class="panel x-result" id="${id}-result" aria-live="polite"><noscript>This calculator needs JavaScript.</noscript></div></div>`;
const exHecs = hecsPayoff({ balance: 30000, income: 85000, indexation: 2.8 });
const exSac = salarySacrificeEstimate({ salary: 95000, sacrifice: 5000 });
const exRise = compareOffers({ a: 80000, b: 90000 });
const exCut = taxCut2027(80000);
const GUIDE = {
  '/hecs-repayment-calculator/': {
    about: 'It estimates the compulsory HECS-HELP repayment for 2026–27 and roughly how long your balance may take to clear.',
    steps: ['Enter your current loan balance, which you can find in ATO online services.', 'Enter your yearly repayment income.', 'Add any voluntary repayment you plan to make each year.', 'Keep or change the assumed indexation rate, then read the payoff estimate. Results update as you type.'],
    example: `With a $30,000 balance and $85,000 repayment income, the compulsory repayment is ${money(exHecs.compulsory)} for the year. At 2.8% indexation and no extra payments, ${exHecs.cleared ? `the loan clears in about ${exHecs.years} years` : 'the loan does not clear'}.`,
    mistakes: ['Entering salary when your repayment income is higher.', 'Treating the payoff year as fixed. Income, thresholds and indexation all change.'],
    faqs: [['Do voluntary repayments replace compulsory ones?', 'No. Compulsory repayments still apply while you have a balance and your income is above the threshold.'], ['Does salary sacrifice lower my repayment?', 'No. Reportable super contributions are added back into repayment income.']]
  },
  '/salary-sacrifice-calculator/': {
    about: 'It compares your take-home pay and super with and without putting part of your salary into super.',
    steps: ['Enter your yearly salary before super.', 'Enter the amount you would sacrifice in a year.', 'Tick the study loan box if you have one.', 'Compare the drop in take-home pay with the amount added to super.'],
    example: `On a $95,000 salary, sacrificing $5,000 lowers take-home pay by about ${money(exSac.takeHomeDrop)} a year and adds ${money(exSac.addedToSuper)} to super after 15% tax, a net benefit of about ${money(exSac.netBenefit)}.`,
    mistakes: ['Forgetting that employer super counts towards the $32,500 cap.', 'Sacrificing money you may need before retirement.'],
    faqs: [['Can I take sacrificed super out whenever I like?', 'No. It generally stays in super until you meet a condition of release.'], ['Is sacrificed super taxed?', 'It is generally taxed at 15% inside the fund. High income earners may pay extra Division 293 tax.']]
  },
  '/pay-rise-calculator/': {
    about: 'It shows how two salaries or job offers differ after tax, in take-home pay and employer super.',
    steps: ['Enter your current salary or the first offer as Salary A.', 'Enter the new or second offer as Salary B.', 'Tick the box for any figure that already includes super.', 'Add the study loan or surcharge options if they apply, then read the difference.'],
    example: `Moving from $80,000 to $90,000 plus super adds about ${money(exRise.takeHomeDiff)} a year to take-home pay, or ${money(exRise.takeHomeDiff / 26)} a fortnight, with ${money(exRise.superDiff)} more employer super. No study loan or surcharge is included.`,
    mistakes: ['Comparing a package that includes super with a salary plus super.', 'Ignoring leave, hours, bonuses and job security.'],
    faqs: [['Does this include the Medicare levy surcharge?', 'Only if you tick the no hospital cover box. It then uses the single thresholds.'], ['Is the difference the same every pay day?', 'Not necessarily. Payroll withholding follows ATO schedules, and the final figure is settled at tax time.'], ['Does a pay rise change my employer super?', 'Usually yes, because employer super is worked out as a percentage of ordinary earnings.']]
  },
  '/tax-cut-2027-calculator/': {
    about: 'It estimates how much less income tax you may pay in 2027–28 than in 2026–27 on the same work income.',
    steps: ['Enter your taxable income from work.', 'Read the estimated yearly saving.', 'Check how much comes from the rate change and how much from the new offset.'],
    example: `On $80,000 of work income, estimated income tax falls from ${money(exCut.now)} to ${money(exCut.next)}, a saving of ${money(exCut.saving)} a year.`,
    mistakes: ['Expecting the change before 1 July 2027.', 'Entering investment income, which does not count for the new offset.'],
    faqs: [['Is the Working Australians Tax Offset refundable?', 'No. It can reduce tax to nil but is not paid out beyond that.'], ['Which rate changes?', 'The 15% rate on income from $18,201 to $45,000 becomes 14%.'], ['Does this include the Medicare levy?', 'No. It compares income tax only.']]
  }
};
const calcPage = ({ path, name, title, description, h1, intro, form, explain, links, src, faqs, keywords }) => {
  const more = GUIDE[path];
  write(`${path.slice(1)}index.html`, page({ path, title, description, crumbs: [[name, path]], h1, intro, faqs: [...faqs, ...more.faqs], extraScripts: ['/assets/js/extras.js'],
    schema: [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: h1, applicationCategory: 'FinanceApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'AUD' } }],
    body: `<section class="section"><div class="container" data-tool="${path.slice(1, -1)}">${form}</div></section>${wrap(`${card(`<h2>What this calculator does</h2><p>${more.about}</p><h2>How to use it</h2><ol>${more.steps.map((x) => `<li>${x}</li>`).join('')}</ol><h2>Worked example</h2><p>${more.example}</p>${explain}<h2>Common mistakes</h2><ul>${more.mistakes.map((x) => `<li>${x}</li>`).join('')}</ul>${sources(src)}<p>General estimate only, not tax or financial advice.</p>`)}<h2>Next step</h2>${tiles(links)}`)}` }));
  add(path, name, keywords);
};
calcPage({
  path: '/hecs-repayment-calculator/', name: 'HECS repayment calculator', keywords: 'help hecs study loan payoff threshold',
  title: 'HECS Repayment Calculator 2026–27: Payoff Time & Balance', description: 'Estimate your 2026–27 HECS-HELP repayment and how many years it may take to clear your balance, including indexation and extra payments.',
  h1: 'HECS-HELP repayment calculator', intro: 'See what comes out this year and roughly when the loan could be gone.',
  form: widget('hecs', 'hecs', field('balance', 'Current loan balance ($)', 30000) + field('income', 'Repayment income a year ($)', 85000) + field('voluntary', 'Extra voluntary repayment a year ($)', 0) + field('indexation', 'Assumed indexation a year (%)', 2.8, 'max="20"')),
  explain: '<h2>How it works</h2><p>The compulsory repayment uses the 2026–27 marginal bands: nothing up to $69,528, then 15c per dollar, then 17c above $129,717, and 10% of total repayment income from $186,051. The payoff estimate adds indexation each year before subtracting repayments. The 2026 indexation rate was 2.8%; future rates are unknown.</p><h2>Should I pay it off early?</h2><p>A voluntary payment reduces the amount that gets indexed, but you cannot get it back. Compare that with keeping emergency savings or paying debts that charge interest.</p>',
  links: [['HECS guide', '/blog/hecs-help-repayments-2026-27/', 'Thresholds with examples'], ['Salary calculator', '/salary-calculator-australia/', 'Take-home pay with HELP']],
  src: [ATO_HELP, ['ATO – Study loan indexation rates', 'https://www.ato.gov.au/tax-rates-and-codes/study-and-training-loan-indexation-rates']],
  faqs: [['At what income do I start repaying HECS in 2026–27?', 'Compulsory repayments start when repayment income is above $69,528.'], ['Does HECS charge interest?', 'No. The balance is indexed on 1 June each year on amounts unpaid for more than 11 months.']]
});
calcPage({
  path: '/salary-sacrifice-calculator/', name: 'Salary sacrifice calculator', keywords: 'super contributions packaging concessional',
  title: 'Salary Sacrifice Calculator 2026–27: Super vs Take-Home', description: 'Compare take-home pay and super with and without salary sacrifice, with the 2026–27 $32,500 concessional cap check.',
  h1: 'Salary sacrifice into super calculator', intro: 'See what your take-home gives up and what your super gains.',
  form: widget('sacrifice', 'sacrifice', field('salary', 'Salary before super ($)', 95000) + field('sacrifice', 'Amount to sacrifice a year ($)', 5000) + check('help', 'I have a HECS-HELP or study loan')),
  explain: '<h2>How the net benefit is worked out</h2><p>The amount added to super after 15% contributions tax, minus the fall in take-home pay. It assumes your employer keeps paying 12% on your full salary. Medicare levy surcharge, Division 293 tax and investment returns are not included.</p>',
  links: [['Is it worth it?', '/blog/salary-sacrifice-into-super/', 'Examples and traps'], ['Salary calculator', '/salary-calculator-australia/', 'Full pay breakdown']],
  src: [['ATO – Contributions caps', 'https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/contributions-caps'], ATO_RATES],
  faqs: [['What is the concessional cap for 2026–27?', 'It is $32,500, including employer contributions and salary sacrifice.'], ['Does salary sacrifice reduce HECS repayments?', 'No. Sacrificed super is added back when repayment income is worked out.']]
});
calcPage({
  path: '/pay-rise-calculator/', name: 'Pay rise and job offer calculator', keywords: 'compare salary offers increase raise',
  title: 'Pay Rise Calculator: Compare Two Salaries After Tax', description: 'Compare a pay rise or two job offers side by side: take-home pay per fortnight, per year and employer super, 2026–27.',
  h1: 'Pay rise and job offer comparison', intro: 'What is the difference in your bank account, not just on paper?',
  form: widget('compare', 'compare', field('a', 'Salary A: current or first offer ($)', 80000) + check('aIncludesSuper', 'Salary A includes super') + field('b', 'Salary B: new or second offer ($)', 90000) + check('bIncludesSuper', 'Salary B includes super') + check('help', 'I have a HECS-HELP or study loan') + check('mls', 'No private hospital cover: include Medicare levy surcharge (single)')),
  explain: '<h2>Compare like with like</h2><p>A $90,000 package including super is not the same as $90,000 plus super. Tick the boxes to match each offer. Also weigh leave, hours, bonuses and job security, which no calculator can price for you.</p>',
  links: [['After-tax pay table', '/salary/', '$45k to $200k'], ['Annual leave', '/annual-leave-calculator/', 'Check your balance before you move']],
  src: [ATO_RATES, ATO_HELP],
  faqs: [['Can a pay rise reduce my take-home pay because of tax brackets?', 'Tax brackets alone cannot do that, because a higher rate applies only to the income above each threshold. Surcharges and income-tested payments are separate matters.']]
});
calcPage({
  path: '/tax-cut-2027-calculator/', name: '2027 tax cut calculator', keywords: 'july 2027 wato 14 percent next year',
  title: 'Tax Cut 2027 Calculator: Your 2027–28 Saving', description: 'Estimate the income tax difference between 2026–27 and 2027–28 from the 14% rate and the Working Australians Tax Offset.',
  h1: '2027–28 tax cut calculator', intro: 'From 1 July 2027 the 15% rate becomes 14% and a new offset of up to $250 starts.',
  form: widget('taxcut', 'taxcut', field('salary', 'Taxable income from work ($)', 80000)),
  explain: '<h2>What is included</h2><p>The rate change on income between $18,201 and $45,000, worth up to $268, plus the non-refundable Working Australians Tax Offset of up to $250. People without income from work do not get the offset, so do not use this estimate for investment-only income.</p>',
  links: [['Tax brackets guide', '/blog/australian-tax-brackets-2026-27/', 'Both years explained'], ['Income tax calculator', '/income-tax-calculator-australia/', 'This year’s tax']],
  src: [ATO_RATES, ['ATO – Working Australians tax offset', 'https://www.ato.gov.au/about-ato/new-legislation/in-detail/individuals/working-australians-tax-offset']],
  faqs: [['When does the 2027 tax cut start?', 'It applies from 1 July 2027, the start of the 2027–28 income year.']]
});

/* ---------- Guides ---------- */
const NAMES = { '/income-tax-calculator-australia/': 'Income tax calculator', '/tax-cut-2027-calculator/': '2027 tax cut calculator', '/payg-withholding-calculator/': 'PAYG withholding calculator', '/tax-refund-calculator/': 'Tax refund calculator', '/hecs-repayment-calculator/': 'HECS repayment calculator', '/salary-calculator-australia/': 'Salary calculator', '/redundancy-pay-calculator/': 'Redundancy pay calculator', '/annual-leave-calculator/': 'Annual leave calculator', '/working-days-2027/': 'Working days 2027', '/business-days-calculator/': 'Business days calculator', '/salary-sacrifice-calculator/': 'Salary sacrifice calculator' };
for (const a of ARTICLES) {
  const path = `/blog/${a.slug}/`;
  const others = ARTICLES.filter((o) => o !== a);
  const start = ARTICLES.indexOf(a);
  write(`blog/${a.slug}/index.html`, page({
    path, title: a.title, description: a.description, crumbs: [['Guides', '/blog/'], [a.title, path]], h1: a.title, intro: esc(a.description), faqs: a.faqs,
    schema: [{ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, datePublished: UPDATED_ISO, dateModified: UPDATED_ISO, author: { '@type': 'Organization', name: 'Aussie Calculator' } }],
    body: wrap(`<div class="answer-box"><strong>Short answer</strong><p>${a.answer}</p></div>${card(`${a.body}${sources(a.sources)}<p>General information only. It is not tax, legal or financial advice.</p>`)}<h2>Related tools</h2>${tiles(a.related.map((u) => [NAMES[u], u]))}<h2>Read next</h2>${tiles([0, 1, 2].map((k) => others[(start + k) % others.length]).map((o) => [o.title, `/blog/${o.slug}/`]))}`)
  }));
  add(path, a.title, `guide ${a.description}`);
}
write('blog/index.html', page({
  path: '/blog/', title: 'Australian Pay, Tax & Leave Guides | Aussie Calculator', description: 'Plain-English guides to Australian tax brackets, second jobs, HECS, redundancy, annual leave, salary sacrifice and tax refunds.',
  crumbs: [['Guides', '/blog/']], h1: 'Guides in plain English', intro: 'Short answers first, then the detail, with official sources.',
  body: wrap(tiles(ARTICLES.map((a) => [a.title, `/blog/${a.slug}/`, esc(a.description)])))
}));
add('/blog/', 'All guides', 'blog articles');

/* ---------- Home ---------- */
const cardLink = (title, url, icon, text, keywords) => `<a class="calculator-card" data-search="${keywords}" href="${url}"><span class="calculator-icon" aria-hidden="true">${icon}</span><h3>${title}</h3><p>${text}</p><span class="card-link">Open →</span></a>`;
const group = (title, cards) => `<div class="category-block"><div class="category-heading"><h2>${title}</h2></div><div class="calculator-grid">${cards.join('')}</div></div>`;
const directory = group('Pay and salary', [
  cardLink('Salary Calculator', '/salary-calculator-australia/', '$', 'Take-home pay by week, fortnight, month or year.', 'salary take home pay wage calculator pay hecs help'),
  cardLink('PAYG Withholding', '/payg-withholding-calculator/', '%', 'Estimate tax withheld from a regular pay.', 'payg withholding tax withheld weekly fortnightly'),
  cardLink('Pay Rise Compare', '/pay-rise-calculator/', '⇄', 'Two salaries or offers side by side.', 'pay rise compare offers'),
  cardLink('Salary Sacrifice', '/salary-sacrifice-calculator/', '+', 'Super gained against take-home given up.', 'salary sacrifice super')
]) + group('Tax', [
  cardLink('Income Tax', '/income-tax-calculator-australia/', 'T', 'Tax, offsets and Medicare for 2026–27.', 'income tax brackets'),
  cardLink('Tax Refund', '/tax-refund-calculator/', '↗', 'Possible refund or bill from tax withheld.', 'tax refund return'),
  cardLink('HECS Repayment', '/hecs-repayment-calculator/', 'H', 'This year’s repayment and payoff time.', 'hecs help student loan study debt'),
  cardLink('2027 Tax Cut', '/tax-cut-2027-calculator/', '★', 'What changes for you from July 2027.', 'tax cut 2027 wato'),
  cardLink('Capital Gains Tax', '/capital-gains-tax-calculator/', 'Δ', 'Estimate tax on a capital gain.', 'capital gains tax cgt shares property')
]) + group('Work and family', [
  cardLink('Annual Leave', '/annual-leave-calculator/', '▣', 'Leave accrued, remaining and its value.', 'annual leave accrual payout loading'),
  cardLink('Business Days', '/business-days-calculator/', '▦', 'Count working days between two dates.', 'business days working days public holidays'),
  cardLink('Redundancy Pay', '/redundancy-pay-calculator/', '↔', 'Minimum NES pay and the tax-free limit.', 'redundancy pay severance'),
  cardLink('Family Tax Benefit', '/family-tax-benefit-calculator/', '♡', 'A guide to FTB Part A and Part B.', 'family tax benefit ftb children')
]);
write('index.html', page({
  path: '/', home: true, title: 'Australian Pay & Tax Calculators 2026–27 | Aussie Calculator', description: 'Free Australian salary, tax, HECS, super, leave and redundancy calculators with plain-English guides and 2026–27 rates.',
  extraScripts: ['/assets/js/extras.js'],
  schema: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Aussie Calculator', url: '__SITE_URL__/', inLanguage: 'en-AU' }],
  body: `<section class="home-hero"><div class="container home-hero-grid"><div><h1>Know your real pay in seconds</h1><p>Free Australian pay, tax and work calculators using 2026–27 rates. No sign-up, and your numbers stay in your browser.</p>
<form class="home-search" id="calculator-search"><input aria-label="Search calculators" id="calculator-search-input" placeholder="Search: tax, HECS, leave…" type="search"/><p class="home-search-result" id="search-status">Thirteen calculators across pay, tax, work and family.</p></form>
<p class="chips">${[['Salary', '/salary-calculator-australia/'], ['Tax refund', '/tax-refund-calculator/'], ['HECS', '/hecs-repayment-calculator/'], ['Annual leave', '/annual-leave-calculator/']].map(([t, u]) => `<a href="${u}">${t}</a>`).join('')}</p></div>
<div class="quick-card"><h2>Quick pay check</h2>${widget('quickpay', 'quickpay', field('salary', 'Yearly salary before super ($)', 85000) + check('help', 'I have a HECS-HELP debt'))}<p><a data-carry="pay-amount:x-salary" href="/salary-calculator-australia/">Full breakdown →</a></p></div></div></section>
<section class="section" id="calculator-directory"><div class="container">${directory}</div></section>
<section class="section"><div class="container"><h2>Popular salaries after tax</h2><p class="chips light">${[60000, 70000, 80000, 85000, 90000, 100000, 120000, 150000].map((n) => `<a href="${salaryPath(n)}">${money(n)}</a>`).join('')}<a href="/salary/">See all →</a></p></div></section>
<section class="section"><div class="container"><h2>Useful right now</h2>${tiles([['Christmas 2026 leave planner', '/blog/christmas-leave-2026-27/', '3 leave days can give a 10-day break'], ['Working days in 2027', '/working-days-2027/', 'Every state, month by month'], ['Your 2027 tax cut', '/tax-cut-2027-calculator/', 'Starts 1 July 2027'], ['Pay tables', '/pay-tables/', 'Weekly, fortnightly, monthly']])}</div></section>
<section class="section"><div class="container"><h2>Guides</h2>${tiles(ARTICLES.slice(0, 6).map((a) => [a.title, `/blog/${a.slug}/`]))}</div></section>
<section class="section"><div class="container"><div class="content-card"><h2>How we keep estimates honest</h2><p>Each tool shows its assumptions and links to official sources. Aussie Calculator is independent and not affiliated with the ATO, Services Australia or the Fair Work Ombudsman. Results are general estimates, not advice. <a href="/how-it-works.html">See how calculations work</a>.</p></div></div></section>`
}));

/* ---------- Search index and sitemap ---------- */
const core = [['Salary calculator', '/salary-calculator-australia/', 'pay take home'], ['Income tax calculator', '/income-tax-calculator-australia/', 'brackets'], ['PAYG withholding calculator', '/payg-withholding-calculator/', 'tax withheld'], ['Tax refund calculator', '/tax-refund-calculator/', 'return'], ['Annual leave calculator', '/annual-leave-calculator/', 'accrual loading'], ['Business days calculator', '/business-days-calculator/', 'working days'], ['Redundancy pay calculator', '/redundancy-pay-calculator/', 'severance'], ['Family Tax Benefit calculator', '/family-tax-benefit-calculator/', 'ftb'], ['Capital gains tax calculator', '/capital-gains-tax-calculator/', 'cgt'], ['Tax rates 2026–27', '/tax-rates.html', 'brackets']];
write('assets/js/search-index.js', `// Generated by scripts/generate-pages.mjs\nexport const SEARCH_INDEX = ${JSON.stringify([...core, ...searchIndex])};\n`);
const all = ['/', '/about.html', '/contact.html', '/how-it-works.html', '/privacy.html', '/terms.html', ...core.map((c) => c[1]), ...routes];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map((p) => `  <url><loc>__SITE_URL__${p}</loc><lastmod>${UPDATED_ISO}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log(`Generated ${routes.length + 1} pages.`);
