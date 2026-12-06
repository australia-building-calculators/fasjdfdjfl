// Guide articles. Numbers are computed from the site's tax engine so they stay consistent with the calculators.
import { calculateFromAnnualInput as calc, incomeTaxBeforeOffsets, helpRepayment } from '../assets/js/tax-engine.js';
import { redundancyTax, salarySacrificeEstimate, taxCut2027 } from '../assets/js/extras-engine.js';
import { money } from '../scripts/layout.mjs';

const table = (head, rows) => `<div class="table-wrap"><table class="data-table"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

const S = {
  rates: ['ATO – Tax rates for Australian residents', 'https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents'],
  wato: ['ATO – Working Australians tax offset', 'https://www.ato.gov.au/about-ato/new-legislation/in-detail/individuals/working-australians-tax-offset'],
  help: ['ATO – Study and training loan repayment thresholds', 'https://www.ato.gov.au/tax-rates-and-codes/study-and-training-support-loans-rates-and-repayment-thresholds'],
  index: ['ATO – Study loan indexation rates', 'https://www.ato.gov.au/tax-rates-and-codes/study-and-training-loan-indexation-rates'],
  redundancy: ['ATO – Genuine redundancy payments', 'https://www.ato.gov.au/individuals-and-families/jobs-and-employment-types/working-as-an-employee/leaving-your-job/redundancy-payments'],
  nes: ['Fair Work Ombudsman – Redundancy pay', 'https://www.fairwork.gov.au/ending-employment/redundancy/redundancy-pay'],
  leave: ['Fair Work Ombudsman – Annual leave', 'https://www.fairwork.gov.au/leave/annual-leave'],
  hol: ['Fair Work Ombudsman – 2027 public holidays', 'https://www.fairwork.gov.au/employment-conditions/public-holidays/2027-public-holidays'],
  hol26: ['Fair Work Ombudsman – 2026 public holidays', 'https://www.fairwork.gov.au/employment-conditions/public-holidays/2026-public-holidays'],
  cap: ['ATO – Contributions caps', 'https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/contributions-caps'],
  mls: ['ATO – Medicare levy surcharge thresholds', 'https://www.ato.gov.au/individuals-and-families/medicare-and-private-health-insurance/medicare-levy-surcharge/medicare-levy-surcharge-income-thresholds-and-rates'],
  payg: ['ATO – Tax withheld calculator', 'https://www.ato.gov.au/calculators-and-tools/tax-withheld-calculator']
};

const secondTax = (main, extra) => { const a = calc(main), b = calc(main + extra); return (b.incomeTax + b.medicareLevy) - (a.incomeTax + a.medicareLevy); };

export const ARTICLES = [
  {
    slug: 'australian-tax-brackets-2026-27', title: 'Australian Tax Brackets 2026–27 and 2027–28 Explained',
    description: 'The 2026–27 resident tax brackets in plain English, what changes on 1 July 2027, and worked examples of how marginal tax really works.',
    answer: 'For 2026–27, Australian residents pay no income tax on the first $18,200, then 15%, 30%, 37% and 45% on each slice above that. From 1 July 2027 the 15% rate drops to 14%.',
    body: `<h2>2026–27 resident tax rates</h2>${table(['Taxable income', 'Tax on this income'], [['$0 – $18,200', 'Nil'], ['$18,201 – $45,000', '15c for each $1 over $18,200'], ['$45,001 – $135,000', '$4,020 plus 30c for each $1 over $45,000'], ['$135,001 – $190,000', '$31,020 plus 37c for each $1 over $135,000'], ['$190,001 and over', '$51,370 plus 45c for each $1 over $190,000']])}
<p>These figures do not include the Medicare levy (usually 2%) or offsets such as the Low Income Tax Offset.</p>
<h2>A pay rise never costs you money through tax brackets</h2>
<p>A higher rate applies only to the dollars inside that bracket. If your income moves from $45,000 to $46,000, only the extra $1,000 is taxed at 30%. The first $45,000 is taxed exactly as before.</p>
<h2>Worked examples</h2>${table(['Taxable income', 'Income tax before offsets', 'Average rate'], [45000, 60000, 80000, 100000, 150000].map((n) => [money(n), money(incomeTaxBeforeOffsets(n)), `${(incomeTaxBeforeOffsets(n) / n * 100).toFixed(1)}%`]))}
<p>Your <strong>marginal rate</strong> is the rate on your next dollar. Your <strong>average rate</strong> is total tax divided by total income, and it is always lower.</p>
<h2>What changes from 1 July 2027</h2>
<p>The second bracket rate falls from 15% to 14%. A new Working Australians Tax Offset of up to $250 also starts for people with income from work. It can reduce tax to nil but is not refunded. On ${money(80000)} of wages the two changes are worth about ${money(taxCut2027(80000).saving)} a year.</p>
<p><a class="btn" href="/tax-cut-2027-calculator/">Check your 2027–28 saving</a></p>`,
    sources: [S.rates, S.wato], related: ['/income-tax-calculator-australia/', '/tax-cut-2027-calculator/']
  },
  {
    slug: 'tax-on-a-second-job', title: 'How Is a Second Job Taxed in Australia?',
    description: 'Why a second job seems to be taxed more, what the tax-free threshold has to do with it, and how to estimate the real extra tax for the year.',
    answer: 'There is no special second-job tax rate. Your incomes are added together at tax time. More is withheld from the second pay because you normally claim the tax-free threshold with only one employer.',
    body: `<h2>Why the second payslip looks heavily taxed</h2><p>The first $18,200 of your yearly income is tax-free once, not once per job. If your main employer already applies the threshold, your second employer withholds tax from the first dollar.</p>
<h2>What the extra income really adds</h2><p>These estimates compare annual income tax and Medicare levy with and without the second job.</p>${table(['Main job', 'Second job', 'Extra tax for the year', 'You keep'], [[30000, 10000], [50000, 10000], [60000, 15000], [90000, 20000]].map(([a, b]) => [money(a), money(b), money(secondTax(a, b)), money(b - secondTax(a, b))]))}
<h2>Avoiding a surprise bill</h2><ul><li>Usually claim the threshold only with the job that pays you more.</li><li>Tell both employers if you have a HELP or study loan. Repayments are worked out on your combined income, so two small jobs can together cross the threshold.</li><li>If your combined income is high, you can ask an employer to withhold extra.</li><li>Check the year-to-date tax on both income statements before 30 June.</li></ul>
<h2>Will I get it back?</h2><p>If more was withheld than your final tax, the difference comes back when you lodge. If less was withheld, you pay the gap.</p>`,
    sources: [S.rates, S.payg], related: ['/payg-withholding-calculator/', '/tax-refund-calculator/']
  },
  {
    slug: 'hecs-help-repayments-2026-27', title: 'HECS-HELP Repayments 2026–27: How Much Comes Out of Your Pay',
    description: 'The 2026–27 study loan repayment thresholds, examples by salary, what counts as repayment income and how indexation affects your balance.',
    answer: 'In 2026–27 you make no compulsory repayment on repayment income up to $69,528. Above that you repay 15c per extra dollar, then 17c above $129,717. From $186,051 it is 10% of your whole repayment income.',
    body: `<h2>2026–27 thresholds</h2>${table(['Repayment income', 'Compulsory repayment'], [['Up to $69,528', 'Nil'], ['$69,529 – $129,717', '15c for each $1 over $69,528'], ['$129,718 – $186,050', '$9,028 plus 17c for each $1 over $129,717'], ['$186,051 and over', '10% of total repayment income']])}
<h2>Examples by salary</h2>${table(['Salary', 'Repayment a year', 'About per fortnight'], [65000, 75000, 90000, 110000, 140000].map((n) => [money(n), money(helpRepayment(n)), money(helpRepayment(n) / 26)]))}
<p>These assume salary is your only repayment income.</p>
<h2>Repayment income is more than salary</h2><p>It also includes reportable fringe benefits, reportable super contributions (such as salary sacrifice), total net investment losses and exempt foreign employment income. This is why salary sacrificing does not lower your HELP repayment.</p>
<h2>Indexation</h2><p>Study loans do not charge interest, but the part unpaid for more than 11 months is indexed on 1 June each year. The 2026 rate was 2.8%. Compulsory repayments are credited after you lodge your return, so money withheld from your pay does not reduce the balance before that date.</p>
<p><a class="btn" href="/hecs-repayment-calculator/">Estimate your payoff time</a></p>`,
    sources: [S.help, S.index], related: ['/hecs-repayment-calculator/', '/salary-calculator-australia/']
  },
  {
    slug: 'is-redundancy-pay-tax-free', title: 'Is Redundancy Pay Tax Free in Australia? 2026–27 Limits',
    description: 'How much of a genuine redundancy payment is tax-free in 2026–27, how the limit is worked out, and what is taxed separately.',
    answer: 'Part of a genuine redundancy payment is tax-free. For 2026–27 the limit is $13,598 plus $6,801 for each complete year of service. Amounts above it are taxed as an employment termination payment.',
    body: `<h2>Tax-free limit by years of service</h2>${table(['Complete years', 'Tax-free up to'], [1, 2, 3, 5, 7, 10, 15].map((y) => [y, money(redundancyTax({ payment: 0, years: y }).limit)]))}
<h2>What "genuine redundancy" means</h2><p>Broadly, your job is no longer needed and you are not simply being replaced. Resigning, finishing a contract term or being dismissed for performance does not normally qualify. Age limits and other conditions apply, so check the ATO rules.</p>
<h2>What can be included</h2><p>Severance pay, payment in lieu of notice and a gratuity can form part of a genuine redundancy payment.</p><p>Unused annual leave and long service leave are not part of the tax-free amount. They are taxed under their own rules.</p>
<h2>How much redundancy pay is the minimum?</h2><p>Under the National Employment Standards the minimum runs from 4 weeks of base pay (at least 1 year of service) to 16 weeks (9 to under 10 years), then 12 weeks from 10 years. Many small businesses with fewer than 15 employees are exempt, and awards or agreements may give more.</p>
<p><a class="btn" href="/redundancy-pay-calculator/">Calculate redundancy pay</a></p>`,
    sources: [S.redundancy, S.nes], related: ['/redundancy-pay-calculator/', '/annual-leave-calculator/']
  },
  {
    slug: 'how-annual-leave-accrues', title: 'How to Calculate Annual Leave: Accrual, Pro Rata and Loading',
    description: 'Work out annual leave accrued per week, fortnight or month, pro rata leave for part-time hours, and how leave loading is calculated.',
    answer: 'Full-time and part-time employees generally get 4 weeks of paid annual leave a year, based on ordinary hours. At 38 hours a week that is 152 hours a year, or about 2.92 hours each week.',
    body: `<h2>Accrual by weekly hours</h2>${table(['Ordinary hours a week', 'Per week', 'Per fortnight', 'Per month', 'Per year'], [38, 30, 24, 20, 15].map((h) => [h, `${(h * 4 / 52).toFixed(2)} h`, `${(h * 4 / 26).toFixed(2)} h`, `${(h * 4 / 12).toFixed(2)} h`, `${h * 4} h`]))}
<h2>Pro rata leave</h2><p>Pro rata simply means in proportion. Someone working 20 ordinary hours a week earns 20 × 4 = 80 hours a year. After 7 months that is about 80 × 7 ÷ 12 = 46.7 hours.</p>
<h2>Leave loading</h2><p>Some awards and agreements add a loading, often 17.5%. It is not automatic for everyone. For 38 hours at $35, the base pay is $1,330. With a 17.5% loading it would be $1,562.75.</p>
<h2>Casuals and shiftworkers</h2><p>Casual employees do not get paid annual leave under the National Employment Standards. Some shiftworkers receive 5 weeks.</p>
<h2>When you leave a job</h2><p>Unused annual leave is paid out, including loading where it would have applied.</p>
<p><a class="btn" href="/annual-leave-calculator/">Calculate your balance</a></p>`,
    sources: [S.leave], related: ['/annual-leave-calculator/', '/working-days-2027/']
  },
  {
    slug: 'christmas-leave-2026-27', title: 'Christmas 2026 to New Year 2027: How Much Leave Do You Need?',
    description: 'Count the working days between Christmas 2026 and New Year 2027 and plan how many days of annual leave a shutdown will use.',
    answer: 'For a Monday-to-Friday worker in most places, taking Tuesday 29 to Thursday 31 December 2026 off (3 leave days) links Christmas to New Year for a 10-day break from 25 December to 3 January.',
    body: `<h2>The dates</h2>${table(['Date', 'What it is'], [['Thursday 24 December', 'Normal workday (some states have an evening part-day holiday)'], ['Friday 25 December', 'Christmas Day'], ['Monday 28 December', 'Boxing Day public holiday'], ['29 – 31 December', 'Normal workdays (3)'], ['Friday 1 January 2027', 'New Year’s Day']])}
<p>State rules differ, and some declare extra or part-day holidays. Check your state list before booking.</p>
<h2>Shutdowns</h2><p>Many businesses close over this period. Whether your employer can direct you to take leave depends on your award or agreement, and any direction must follow its rules. If you have not accrued enough leave, ask early whether leave in advance or unpaid leave applies.</p>
<h2>Public holidays during leave</h2><p>A public holiday that falls on a day you would normally work is paid as a public holiday and is not taken from your annual leave balance.</p>
<h2>Plan 2027 now</h2><p>Easter 2027 falls early: Good Friday is 26 March and Easter Monday is 29 March.</p><p><a class="btn" href="/working-days-2027/">See 2027 working days by state</a></p>`,
    sources: [S.hol26, S.hol, S.leave], related: ['/business-days-calculator/', '/annual-leave-calculator/']
  },
  {
    slug: 'salary-sacrifice-into-super', title: 'Salary Sacrifice Into Super: Is It Worth It in 2026–27?',
    description: 'How salary sacrifice changes take-home pay and super, examples at different salaries, the $32,500 cap and the trade-offs to check.',
    answer: 'Salary sacrificed into super is generally taxed at 15% inside the fund instead of your marginal rate. It usually helps most on higher marginal rates, but you cannot freely access the money until you meet a condition of release.',
    body: `<h2>Example: sacrificing $5,000 a year</h2>${table(['Salary', 'Take-home falls by', 'Super rises by (after 15%)', 'Net benefit'], [60000, 90000, 120000, 160000].map((s) => { const r = salarySacrificeEstimate({ salary: s, sacrifice: 5000 }); return [money(s), money(r.takeHomeDrop), money(r.addedToSuper), money(r.netBenefit)]; }))}
<h2>The cap</h2><p>The concessional contributions cap for 2026–27 is $32,500. It includes your employer’s super as well as salary sacrifice. Some people can also use unused cap from earlier years.</p>
<h2>Check before you start</h2><ul><li>Get the agreement in writing before the pay is earned.</li><li>Ask how your employer calculates its own super contribution.</li><li>HELP repayments and some income tests add the sacrificed amount back.</li><li>High income earners may pay extra Division 293 tax.</li></ul>
<p>This is general information, not financial advice.</p><p><a class="btn" href="/salary-sacrifice-calculator/">Try your own numbers</a></p>`,
    sources: [S.cap, S.rates], related: ['/salary-sacrifice-calculator/', '/salary-calculator-australia/']
  },
  {
    slug: 'medicare-levy-vs-surcharge', title: 'Medicare Levy vs Medicare Levy Surcharge: What Is the Difference?',
    description: 'The 2% Medicare levy and the surcharge for people without private hospital cover are different charges. See who pays each in 2026–27.',
    answer: 'Most residents pay the Medicare levy, usually 2% of taxable income. The surcharge is an extra 1% to 1.5% for higher earners who do not hold appropriate private hospital cover.',
    body: `<h2>Surcharge tiers for singles, 2026–27</h2>${table(['Income for surcharge purposes', 'Surcharge'], [['$105,000 or less', 'Nil'], ['$105,001 – $123,000', '1%'], ['$123,001 – $164,000', '1.25%'], ['Over $164,000', '1.5%']])}
<p>Family thresholds are $210,000, $246,000 and $328,000, rising by $1,500 for each dependent child after the first.</p>
<h2>What it can cost</h2>${table(['Income', '2% levy', 'Surcharge without cover'], [90000, 115000, 140000, 180000].map((n) => [money(n), money(n * 0.02), money(n > 164000 ? n * 0.015 : n > 123000 ? n * 0.0125 : n > 105000 ? n * 0.01 : 0)]))}
<h2>Points people miss</h2><ul><li>Extras-only insurance does not count. It must be appropriate hospital cover.</li><li>The test uses a broader income figure than salary.</li><li>If you held cover for only part of the year, the surcharge can apply to the days without it.</li><li>Low income earners may pay a reduced levy or none.</li></ul>`,
    sources: [S.mls, S.rates], related: ['/income-tax-calculator-australia/', '/tax-refund-calculator/']
  },
  {
    slug: 'estimate-your-tax-refund', title: 'How to Estimate Your Tax Refund (and Why It Can Shrink)',
    description: 'A step-by-step way to estimate your Australian tax refund, the records to gather and the common reasons a refund is smaller than expected.',
    answer: 'Your refund is the tax already withheld minus the tax you actually owe. Deductions lower your taxable income; they are not paid back dollar for dollar.',
    body: `<h2>Four steps</h2><ol><li>Add up all assessable income: wages, interest, dividends, side work and capital gains.</li><li>Subtract allowable deductions to get taxable income.</li><li>Work out tax, offsets, Medicare levy and any loan repayment or surcharge.</li><li>Compare that total with the tax withheld on your income statements.</li></ol>
<h2>What a deduction is worth</h2><p>On the 30% rate, a $500 deduction saves about $150 of income tax plus about $10 of Medicare levy, not $500.</p>
<h2>The $1,000 standard deduction</h2><p>From 2026–27, eligible workers can receive a standard work-related deduction of up to $1,000. It is not added on top of the same actual expenses: work expenses you claim, such as tools or working from home, reduce it dollar for dollar. Union fees and trade, business or professional association memberships are different. You claim them on top and they do not reduce it.</p>
<h2>Why a refund can be smaller</h2><ul><li>A second job or side income had little tax withheld.</li><li>A study loan applied but your employer was not told.</li><li>Interest or investment income was left out of your estimate.</li><li>You did not have hospital cover and the surcharge applied.</li></ul>
<h2>Deadline</h2><p>If you lodge your own return, it is generally due by 31 October after the financial year ends. Registered tax agents can have later dates if you are on their books in time.</p><p><a class="btn" href="/tax-refund-calculator/">Estimate your refund</a></p>`,
    sources: [S.rates, ['ATO – Standard deduction for work-related expenses', 'https://www.ato.gov.au/individuals-and-families/income-deductions-offsets-and-records/deductions-you-can-claim/work-related-deductions/standard-deduction-for-work-related-expenses']], related: ['/tax-refund-calculator/', '/income-tax-calculator-australia/']
  }
];

// Practical depth added to each guide: a worked method, common mistakes and limits.
const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const EXTRA = {
  'australian-tax-brackets-2026-27': () => `<h2>Step by step: ${money(80000)} of taxable income</h2><ol><li>The first $45,000 produces $4,020 of tax.</li><li>The remaining $35,000 is taxed at 30%, which is $10,500.</li><li>Income tax before offsets is ${money(incomeTaxBeforeOffsets(80000))}.</li><li>The usual 2% Medicare levy adds $1,600.</li></ol>
<h2>Common mistakes</h2>${list(['Using your salary as taxable income when you also have interest, side work or deductions.', 'Treating a package that includes super as if it were all salary.', 'Applying your top rate to every dollar.', 'Using 2027–28 rates for a 2026–27 return.'])}
<h2>When these tables do not fit</h2><p>Different rules can apply to foreign residents, working holiday makers, people under 18 with unearned income, and anyone who was a resident for only part of the year. Check the ATO page for your situation.</p>`,
  'tax-on-a-second-job': () => `<h2>Work out your own gap</h2><ol><li>Add the expected yearly pay from both jobs.</li><li>Estimate tax and Medicare levy on that total.</li><li>Multiply the tax withheld on each payslip by the pays left in the year, then add what has already been withheld.</li><li>The difference between steps 2 and 3 is your likely refund or bill.</li></ol>
<h2>Common mistakes</h2>${list(['Claiming the tax-free threshold at both jobs when the combined income is well above $18,200.', 'Forgetting that irregular or seasonal hours change the yearly total.', 'Judging the whole year from one unusually large pay.'])}
<h2>When this method is not enough</h2><p>Work done under your own ABN usually has no tax withheld and follows business rules, so a payroll estimate will understate what you need to set aside.</p>`,
  'hecs-help-repayments-2026-27': () => `<h2>Step by step: ${money(90000)} repayment income</h2><p>Subtract the $69,528 threshold to get $20,472. Fifteen cents of each of those dollars is ${money(helpRepayment(90000))} for the year.</p>
<h2>Voluntary repayments</h2><p>You can pay extra at any time. It does not replace the compulsory amount. A payment the ATO receives before 1 June reduces the balance that is indexed that year, so allow processing time. Voluntary repayments are generally not refundable, so keep enough cash for emergencies first.</p>
<h2>Common mistakes</h2>${list(['Not telling your employer about the loan, which leaves a bill at tax time.', 'Using salary alone when you have salary sacrifice, fringe benefits or investment losses.', 'Assuming the balance drops each payday.'])}`,
  'is-redundancy-pay-tax-free': () => `<h2>Step by step: ${money(80000)} after 7 complete years</h2><p>The limit is $13,598 plus 7 × $6,801, which is ${money(redundancyTax({ payment: 80000, years: 7 }).limit)}. Of an ${money(80000)} genuine redundancy payment, ${money(redundancyTax({ payment: 80000, years: 7 }).taxable)} is above the limit. This example leaves out unused leave.</p>
<h2>Common mistakes</h2>${list(['Rounding 7 years and 11 months up to 8. Only complete years count.', 'Adding unused leave into the tax-free amount.', 'Assuming every payment called a redundancy meets the tax definition.', 'Treating the amount above the limit as tax-free or as ordinary salary.'])}
<h2>Before you sign</h2>${list(['Ask for a written breakdown of each part of the final payment.', 'Check your award, agreement and contract for more than the minimum.', 'Get advice quickly if you think the dismissal was unfair, because time limits are short.'])}`,
  'how-annual-leave-accrues': () => `<h2>Check your payslip balance</h2><ol><li>Take the hours you accrued each year (ordinary weekly hours × 4).</li><li>Multiply by your years of service.</li><li>Subtract the leave hours already taken.</li><li>Compare the result with your payslip, allowing for the date it was calculated.</li></ol><p>For example, 38 hours a week for 2 years is 304 hours. After taking 190 hours, 114 hours remain.</p>
<h2>Common mistakes</h2>${list(['Counting overtime as ordinary hours.', 'Forgetting that unused leave carries over from year to year.', 'Expecting leave to build up during unpaid leave, when it generally does not.', 'Ignoring a change from full-time to part-time hours part way through.'])}
<p>If your figure and your payslip differ, ask payroll for the accrual history before assuming either is wrong.</p>`,
  'christmas-leave-2026-27': () => `<h2>Two ways to book it</h2>${table(['Leave days', 'Dates to request', 'Break'], [['3', '29, 30, 31 December', '25 December to 3 January (10 days)'], ['7', '21 to 24 and 29 to 31 December', '19 December to 3 January (16 days)']])}<p>Both rows assume a Monday-to-Friday week and no extra state holiday.</p>
<h2>Part-time and shift workers</h2><p>A public holiday only gives you a paid day off if you would normally have worked that day. Someone who never works Mondays does not gain from the 28 December holiday. Shift rosters need to be checked day by day.</p>
<h2>Before you book</h2>${list(['Check your leave balance and the notice your workplace requires.', 'Ask whether there is a shutdown and which days it covers.', 'Confirm the public holidays for the state where you work.', 'Get approval in writing before paying for travel.'])}`,
  'salary-sacrifice-into-super': () => `<h2>Check your room under the cap first</h2><p>On a ${money(90000)} salary, 12% employer super is $10,800. That leaves $21,700 of the $32,500 cap before any unused amounts from earlier years.</p>
<h2>When it may not suit you</h2>${list(['You will need the money for rent, debts or a home deposit soon.', 'Your income is low enough that your tax rate is close to the 15% paid inside super.', 'You have no emergency savings.', 'Your employer would calculate its own super on the reduced salary.'])}
<h2>Common mistakes</h2>${list(['Forgetting that employer super counts towards the cap.', 'Counting the amount sacrificed as the benefit. The real gain is super added minus take-home lost.', 'Not rechecking the amount after a pay rise or a job change.'])}`,
  'medicare-levy-vs-surcharge': () => `<h2>Two quick examples</h2><p>A single person with ${money(115000)} of income for surcharge purposes and no hospital cover is in the 1% tier, about $1,150 on top of the levy. A couple is tested on combined income against the family thresholds, even though each person’s surcharge is worked out on their own income.</p>
<h2>Comparing with insurance</h2><p>Compare the yearly surcharge with the premium of a policy that counts as appropriate hospital cover, and also consider excess and what is actually covered. A cheaper premium alone does not tell you whether a policy suits you.</p>
<h2>Common mistakes</h2>${list(['Ignoring a spouse’s income in the family test.', 'Leaving out reportable fringe benefits or reportable super contributions.', 'Buying cover late in the year and expecting no surcharge for the earlier days.'])}`,
  'estimate-your-tax-refund': () => `<h2>Worked example with union fees</h2><p>An employee with only $600 of union fees can claim the $1,000 standard deduction and the $600 fees, $1,600 in total. On the 30% rate plus the 2% Medicare levy, the $600 is worth about $192.</p>
<h2>Records to gather</h2>${list(['Income statements from every employer.', 'Bank interest, dividend and managed fund statements.', 'Receipts for union fees, memberships, donations and income protection premiums.', 'Receipts for work expenses if you will claim more than the standard deduction.', 'Your private health insurance statement.'])}
<h2>When an estimate can be far off</h2><p>Capital gains, rental property, business or ABN income, foreign income and part-year residency can all change the result a lot. Use the ATO or a registered tax agent for those.</p>`
};
for (const article of ARTICLES) {
  const add = EXTRA[article.slug];
  if (!add) throw new Error(`No extra content for ${article.slug}`);
  const at = article.body.lastIndexOf('<p><a class="btn"');
  const cut = at < 0 ? article.body.length : at;
  article.body = article.body.slice(0, cut) + add() + article.body.slice(cut);
}

// Reading order for each guide: what it is, how it works, example, then mistakes and other points.
const ORDER = {
  'australian-tax-brackets-2026-27': ['2026–27 resident', 'A pay rise', 'Step by step', 'Worked examples', 'Common mistakes', 'What changes', 'When these'],
  'tax-on-a-second-job': ['Why the second', 'Work out your own', 'What the extra', 'Avoiding', 'Common mistakes', 'Will I get', 'When this'],
  'hecs-help-repayments-2026-27': ['2026–27 thresholds', 'Repayment income', 'Step by step', 'Examples by', 'Indexation', 'Voluntary', 'Common mistakes'],
  'is-redundancy-pay-tax-free': ['What "genuine', 'Tax-free limit', 'Step by step', 'What can be', 'How much redundancy', 'Common mistakes', 'Before you sign'],
  'how-annual-leave-accrues': ['Accrual by', 'Pro rata', 'Check your payslip', 'Leave loading', 'Casuals', 'When you leave', 'Common mistakes'],
  'christmas-leave-2026-27': ['The dates', 'Two ways', 'Public holidays', 'Part-time', 'Shutdowns', 'Before you book', 'Plan 2027'],
  'salary-sacrifice-into-super': ['The cap', 'Check your room', 'Example', 'Check before', 'When it may', 'Common mistakes'],
  'medicare-levy-vs-surcharge': ['Surcharge tiers', 'What it can', 'Two quick', 'Comparing', 'Points people', 'Common mistakes'],
  'estimate-your-tax-refund': ['Four steps', 'What a deduction', 'The $1,000', 'Worked example', 'Records', 'Why a refund', 'Deadline', 'When an estimate']
};
const FAQS = {
  'australian-tax-brackets-2026-27': [['What is the tax-free threshold in 2026–27?', 'It is $18,200 for a full-year Australian resident.'], ['Do these rates include the Medicare levy?', 'No. The levy, usually 2%, is charged separately.'], ['When does the 14% rate start?', 'From 1 July 2027.']],
  'tax-on-a-second-job': [['Is there a special tax rate for a second job?', 'No. Both incomes are added together and taxed at the normal rates.'], ['Should I claim the tax-free threshold twice?', 'Usually not. Claim it with the job that pays you more.'], ['Does a second job affect HELP repayments?', 'Yes. Repayments are based on your combined repayment income.']],
  'hecs-help-repayments-2026-27': [['What is the 2026–27 repayment threshold?', 'No compulsory repayment applies up to $69,528 of repayment income.'], ['Does HECS-HELP charge interest?', 'No, but the balance is indexed on 1 June.'], ['Can I make extra repayments?', 'Yes, you can make voluntary repayments at any time.']],
  'is-redundancy-pay-tax-free': [['What is the tax-free limit for 2026–27?', 'It is $13,598 plus $6,801 for each complete year of service.'], ['Is unused annual leave part of the tax-free amount?', 'No. It is taxed under its own rules.'], ['Is every redundancy payment tax-free?', 'No. It must meet the genuine redundancy conditions, and only the amount up to the limit is tax-free.']],
  'how-annual-leave-accrues': [['How many hours of annual leave does a full-time worker get?', 'At 38 ordinary hours a week it is 152 hours a year.'], ['Do casual employees get paid annual leave?', 'Not under the National Employment Standards.'], ['Is leave loading automatic?', 'No. It depends on your award, agreement or contract.']],
  'christmas-leave-2026-27': [['How many leave days link Christmas 2026 and New Year?', 'Three, for a Monday-to-Friday worker in most places: 29, 30 and 31 December.'], ['Is 28 December 2026 a public holiday?', 'It is the Boxing Day public holiday; check your state list for local rules.'], ['Does a public holiday come out of my leave balance?', 'Not when it falls on a day you would normally work.']],
  'salary-sacrifice-into-super': [['What is the concessional cap for 2026–27?', 'It is $32,500, including employer super.'], ['Does salary sacrifice reduce HELP repayments?', 'No. The sacrificed amount is added back into repayment income.'], ['Can I access the money early?', 'Generally not until you meet a condition of release.']],
  'medicare-levy-vs-surcharge': [['Is the surcharge the same as the Medicare levy?', 'No. It is an extra charge on top of the levy for some people without hospital cover.'], ['Does extras cover avoid the surcharge?', 'No. You need appropriate hospital cover.'], ['What is the single threshold for 2026–27?', 'No surcharge applies at $105,000 or less of income for surcharge purposes.']],
  'estimate-your-tax-refund': [['Is a deduction refunded dollar for dollar?', 'No. It lowers taxable income, so the saving depends on your tax rate.'], ['Are union fees part of the $1,000 standard deduction?', 'No. They are claimed on top and do not reduce it.'], ['When is a self-lodged return due?', 'Generally by 31 October after the financial year ends.']]
};
for (const article of ARTICLES) {
  const buttons = article.body.match(/<p><a class="btn"[^>]*>.*?<\/a><\/p>/g) || [];
  const rest = buttons.reduce((html, b) => html.replace(b, ''), article.body);
  const parts = rest.split(/(?=<h2>)/);
  const lead = parts[0].startsWith('<h2>') ? '' : parts.shift();
  const order = ORDER[article.slug];
  const rank = (part) => order.findIndex((start) => part.startsWith(`<h2>${start}`));
  if (parts.length !== order.length || parts.some((p) => rank(p) < 0)) throw new Error(`Section order out of date for ${article.slug}`);
  // The general disclaimer stays at the end after reordering.
  let tail = '';
  const cleaned = parts.map((p) => p.replace(/<p>This is general information, not financial advice\.<\/p>/, (m) => { tail = m; return ''; }));
  article.body = lead + cleaned.sort((a, b) => rank(a) - rank(b)).join('') + tail + buttons.join('');
  article.faqs = FAQS[article.slug];
}
