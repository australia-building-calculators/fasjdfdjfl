import { calculateTool } from './calculator-engine.js';

const $ = (s, r=document) => r.querySelector(s);
const money = new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',maximumFractionDigits:2});
const plainNumber = new Intl.NumberFormat('en-AU',{maximumFractionDigits:2});
const root = document.querySelector('main[data-tool]');
const tool = root?.dataset.tool;
const form = $('#tool-form');
const fieldsBox = $('#tool-fields');
let lastResult = null;
let autoHolidayDates = [];
let holidayRequestToken = 0;
const holidayCache = new Map();
const holidaySubdivision = {ACT:'AU-ACT',NSW:'AU-NSW',NT:'AU-NT',QLD:'AU-QLD',SA:'AU-SA',TAS:'AU-TAS',VIC:'AU-VIC',WA:'AU-WA'};

function field({id,label,type='number',value='',min,max,step='any',hint='',full=false,options=[],checked=false,required=false,placeholder=''}) {
  const wrap=document.createElement('div');
  wrap.className=`tool-field${full?' full':''}`;
  if(type==='checkbox'){
    wrap.classList.add('full');
    const row=document.createElement('div'); row.className='tool-check';
    const input=document.createElement('input'); input.type='checkbox'; input.id=id; input.name=id; input.checked=checked; input.defaultChecked=checked;
    const lab=document.createElement('label'); lab.htmlFor=id; lab.textContent=label;
    if(hint){const small=document.createElement('small');small.textContent=hint;lab.append(small);}
    row.append(input,lab);wrap.append(row);return wrap;
  }
  const lab=document.createElement('label');lab.htmlFor=id;lab.textContent=label;wrap.append(lab);
  let input;
  if(type==='select'){
    input=document.createElement('select');
    options.forEach(o=>{const opt=document.createElement('option');opt.value=o.value;opt.textContent=o.label;input.append(opt);});
    input.value=value;
    Array.from(input.options).forEach(opt=>{opt.defaultSelected=opt.value===value;});
  } else if(type==='textarea'){
    input=document.createElement('textarea');input.value=value;input.defaultValue=value;input.placeholder=placeholder||'';input.rows=3;
  } else {
    input=document.createElement('input');input.type=type;input.value=value;input.defaultValue=value;
    if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(step!==undefined)input.step=step;
  }
  input.id=id;input.name=id;if(required)input.required=true;
  if(hint){const hintId=`${id}-hint`;input.setAttribute('aria-describedby',hintId);const small=document.createElement('small');small.id=hintId;small.textContent=hint;wrap.append(input,small);}else wrap.append(input);
  return wrap;
}

function add(fields){fields.forEach(f=>fieldsBox.append(field(f)));}

function buildFields(){
  const localISODate = (date) => { const y=date.getFullYear(); const m=String(date.getMonth()+1).padStart(2,'0'); const d=String(date.getDate()).padStart(2,'0'); return `${y}-${m}-${d}`; };
  const today = new Date();
  const dateIn30Days = new Date(today.getFullYear(), today.getMonth(), today.getDate()+30);
  const sharedMoney={min:0,step:'0.01'};
  switch(tool){
    case 'income-tax': add([
      {id:'income',label:'Annual assessable income before deductions (AUD)',value:80000,min:0,max:10000000,hint:'Enter your total assessable income for the year, not only your salary.',...sharedMoney,required:true},
      {id:'work-related-deductions',label:'Actual work-related expenses (AUD)',value:0,min:0,max:1000000,hint:'Enter eligible work-related expenses such as tools, uniforms, self-education or working from home. Union and professional membership fees have their own field. The estimate compares this total with the available standard deduction (up to $1,000) and does not add the two together. Eligible income-protection premiums and non-work deductions go in other allowable deductions.',...sharedMoney},
      {id:'membership-fees',label:'Union and professional membership fees (AUD)',value:0,min:0,max:1000000,step:'0.01',hint:'Union fees and trade, business or professional association memberships related to your job. These are claimed on top and do not reduce the standard deduction. A subscription not directly related to your job is limited to $42.'},
      {id:'other-deductions',label:'Other allowable deductions (AUD)',value:0,min:0,max:1000000,hint:'Enter eligible income-protection premiums, donations, tax-agent fees and other allowable deductions. Union and professional membership fees have their own field.',...sharedMoney},
      {id:'standard-deduction',label:'Include eligible 2026–27 standard work-related deduction (up to $1,000)',type:'checkbox',checked:true,hint:'Automatically applies for eligible Australian residents with assessable labour income. Uncheck if you are not eligible. The amount is reduced by relevant work-related deductions.'},
      {id:'labour-income',label:'Income from work, if different from your total (AUD)',value:'',min:0,max:10000000,hint:'Leave blank if all your income is salary or wages. Enter 0 if none of it is from work.',...sharedMoney},
      {id:'use-lito',label:'Include Low Income Tax Offset (LITO)',type:'checkbox',checked:true,hint:'The estimate uses published resident LITO amounts where eligible.'},
      {id:'use-medicare',label:'Include standard Medicare levy (2%)',type:'checkbox',checked:true,hint:'Includes the basic single low-income reduction. Family, SAPTO and exemption tests are not fully assessed.'},
      {id:'use-mls',label:'Estimate Medicare Levy Surcharge (no appropriate hospital cover)',type:'checkbox',checked:false,hint:'Optional. Income-for-MLS rules can include additional amounts.'},
      {id:'mls-type',label:'MLS threshold type',type:'select',value:'single',options:[{value:'single',label:'Single'},{value:'family',label:'Family or couple'}]},
      {id:'mls-additions',label:'MLS threshold-only additions (AUD)',value:0,min:0,hint:'Enter threshold-only additions such as reportable super contributions, total net investment losses and exempt foreign employment income. Do not include reportable fringe benefits here.',...sharedMoney},
      {id:'mls-base-additions',label:'Reportable fringe benefits and family trust distribution tax amount (AUD)',value:0,min:0,hint:'These amounts are included in both the MLS threshold test and the surcharge calculation base.',...sharedMoney},
      {id:'partner-income',label:'Partner’s full MLS threshold-test income (AUD)',value:0,min:0,hint:'Enter your partner’s taxable income plus their relevant MLS additions, including reportable fringe benefits, reportable super contributions and net investment losses.',...sharedMoney},
      {id:'mls-children',label:'Number of dependent children (including the first)',value:0,min:0,max:20,step:1,hint:'The family threshold increases by $1,500 for each dependent child after the first.'}
    ]); break;
    case 'payg': add([
      {id:'payment',label:'Gross payment amount (AUD)',value:1800,min:0,max:1000000,hint:'Enter the amount before tax for the selected pay period.',...sharedMoney,required:true},
      {id:'frequency',label:'Pay frequency',type:'select',value:'fortnightly',options:[{value:'weekly',label:'Weekly'},{value:'fortnightly',label:'Fortnightly'},{value:'monthly',label:'Monthly'},{value:'quarterly',label:'Quarterly'}]},
      {id:'threshold',label:'I claim the tax-free threshold from this payer',type:'checkbox',checked:true,hint:'Select this if this employer applies your tax-free threshold.'},
      {id:'lito',label:'Include an estimated LITO amount',type:'checkbox',checked:true,hint:'This estimate applies LITO only when you claim the tax-free threshold from this payer. Actual PAYG scales and declarations can differ.'},
      {id:'medicare',label:'Include a standard Medicare levy estimate',type:'checkbox',checked:true,hint:'Uses the 2026–27 ATO single low-income shade-in points. Family, SAPTO and exemption rules are not fully assessed.'},
      {id:'help',label:'Include an estimated HELP or study-loan repayment',type:'checkbox',checked:false,hint:'Optional annualised repayment estimate using the 2026–27 ATO repayment bands.'},
      {id:'help-fringe-benefits',label:'Annual reportable fringe benefits amount (AUD)',value:0,min:0,max:1000000,hint:'Add your reportable fringe benefits for HELP repayment income.',...sharedMoney},
      {id:'help-net-investment-loss',label:'Annual total net investment loss (AUD)',value:0,min:0,max:1000000,hint:'Include net rental and other net investment losses for HELP repayment income.',...sharedMoney},
      {id:'help-reportable-super',label:'Annual reportable super contributions (AUD)',value:0,min:0,max:1000000,hint:'Include reportable employer and deductible personal super contributions.',...sharedMoney},
      {id:'help-exempt-foreign',label:'Annual exempt foreign employment income (AUD)',value:0,min:0,max:1000000,hint:'Include exempt foreign employment income where relevant.',...sharedMoney}
    ]); break;
    case 'annual-leave': add([
      {id:'hours',label:'Ordinary hours worked per week',value:38,min:0,max:168,step:'0.1',hint:'Use ordinary hours, not overtime hours.',required:true},
      {id:'casual',label:'I am employed as a casual employee',type:'checkbox',checked:false,hint:'Casual employees generally do not accrue paid annual leave under the National Employment Standards.'},
      {id:'service-years',label:'Completed years of service',value:2,min:0,max:60,step:'1',required:true},
      {id:'service-months',label:'Additional months of service',value:0,min:0,max:11,step:'1'},
      {id:'leave-taken',label:'Annual leave already taken (hours)',value:0,min:0,max:5000,step:'0.1',hint:'Subtract leave already used during the service period.'},
      {id:'hourly-rate',label:'Base hourly pay rate (AUD)',value:35,min:0,max:10000,step:'0.01',required:true},
      {id:'shiftworker',label:'I qualify for the 5-week shiftworker entitlement',type:'checkbox',checked:false,hint:'Only select this if the Fair Work definition applies to your role.'},
      {id:'loading',label:'Annual leave loading (%)',value:0,min:0,max:100,step:'0.1',hint:'Enter the percentage in your award or agreement. Leave at 0 if not applicable.'}
    ]); break;
    case 'business-days': add([
      {id:'start',label:'Start date',type:'date',value:localISODate(today),full:false,required:true},
      {id:'end',label:'End date',type:'date',value:localISODate(dateIn30Days),full:false,required:true},
      {id:'include-end',label:'Include the end date in the count',type:'checkbox',checked:true,hint:'When unticked, the end date is excluded.'},
      {id:'holiday-state',label:'Australian state or territory for automatic public holidays',type:'select',value:'',options:[{value:'',label:'Select your state or territory'},{value:'ACT',label:'Australian Capital Territory (ACT)'},{value:'NSW',label:'New South Wales (NSW)'},{value:'NT',label:'Northern Territory (NT)'},{value:'QLD',label:'Queensland (QLD)'},{value:'SA',label:'South Australia (SA)'},{value:'TAS',label:'Tasmania (TAS)'},{value:'VIC',label:'Victoria (VIC)'},{value:'WA',label:'Western Australia (WA)'}],full:true,hint:'State-wide public holidays will be loaded from the public holiday calendar. Add local or regional holidays below if they apply.'},
      {id:'holidays',label:'Additional public holiday dates to exclude',type:'textarea',value:'',full:true,hint:'Paste one date per line in YYYY-MM-DD format, for example 2026-12-25. Use the public holidays that apply to your state, territory or region.'}
    ]); break;
    case 'redundancy': add([
      {id:'service',label:'Continuous service with this employer (years)',value:5,min:0,max:60,step:'0.01',hint:'Use completed continuous service. Unpaid leave that does not count towards service should be excluded.',required:true},
      {id:'weekly-pay',label:'Ordinary weekly base pay (AUD)',value:1500,min:0,max:100000,step:'0.01',hint:'Exclude overtime, penalties, allowances, bonuses and separately identifiable loadings.',required:true},
      {id:'small-business',label:'My employer has fewer than 15 employees',type:'checkbox',checked:false,hint:'Most small business employers are exempt from NES redundancy pay.'},
      {id:'employee-type',label:'Employee category',type:'select',value:'standard',options:[{value:'standard',label:'Employee potentially covered by NES'},{value:'casual',label:'Casual employee'},{value:'apprentice',label:'Apprentice'},{value:'trainee',label:'Trainee employed only for the training arrangement'},{value:'fixed',label:'Employed for a specified period, task or season'},{value:'misconduct',label:'Dismissed for serious misconduct'}]},
      {id:'notice',label:'Base notice or payment in lieu (weeks)',value:0,min:0,max:20,step:'0.5',hint:'Enter the notice weeks before any age-related extra week. If this already includes an extra week, leave the checkbox below unticked.'},
      {id:'notice-over-45',label:'I am over 45 and have at least 2 years of continuous service',type:'checkbox',checked:false,hint:'Adds one extra week to the separate notice estimate, not to redundancy pay.'}
    ]); break;
    case 'tax-refund': add([
      {id:'income',label:'Total assessable income before deductions (AUD)',value:85000,min:0,max:10000000,step:'0.01',hint:'Enter assessable income after any other income adjustments, before the deductions below.',required:true},
      {id:'deductions',label:'Other allowable deductions (excluding work-related expenses) (AUD)',value:2500,min:0,max:1000000,step:'0.01',hint:'Enter eligible deductions such as donations or tax-agent fees. Do not include work-related expenses here.'},
      {id:'work-related-deductions',label:'Actual work-related expenses (AUD)',value:0,min:0,max:1000000,step:'0.01',hint:'Enter eligible work-related expenses such as tools, uniforms, self-education or working from home. Union and professional membership fees have their own field. The estimate compares this total with the available standard deduction (up to $1,000) and does not add the two together. Eligible income-protection premiums and non-work deductions go in other allowable deductions.'},
      {id:'membership-fees',label:'Union and professional membership fees (AUD)',value:0,min:0,max:1000000,step:'0.01',hint:'Union fees and trade, business or professional association memberships related to your job. These are claimed on top and do not reduce the standard deduction. A subscription not directly related to your job is limited to $42.'},
      {id:'standard-deduction',label:'Include eligible 2026–27 standard work-related deduction (up to $1,000)',type:'checkbox',checked:true,hint:'Automatically applies for eligible Australian residents with assessable labour income. Uncheck if you are not eligible. The amount is reduced by relevant work-related deductions.'},
      {id:'labour-income',label:'Income from work, if different from your total (AUD)',value:'',min:0,max:10000000,step:'0.01',hint:'Leave blank if all your income is salary or wages. Enter 0 if none of it is from work.'},
      {id:'withheld',label:'Total PAYG tax withheld (AUD)',value:18000,min:0,max:1000000,step:'0.01',hint:'Use total PAYG withholding on your income statement, including study-loan amounts withheld if applicable.',required:true},
      {id:'offsets',label:'Other non-refundable tax offsets (AUD)',value:0,min:0,max:100000,step:'0.01',hint:'Do not include LITO here; it is calculated separately.'},
      {id:'medicare',label:'Include standard Medicare levy (2%)',type:'checkbox',checked:true},
      {id:'use-mls',label:'Estimate Medicare Levy Surcharge (no appropriate hospital cover)',type:'checkbox',checked:false,hint:'Optional. Only switch this on if you and your dependants did not have appropriate hospital cover for the relevant period.'},
      {id:'mls-type',label:'MLS threshold type',type:'select',value:'single',options:[{value:'single',label:'Single'},{value:'family',label:'Family or couple'}]},
      {id:'mls-additions',label:'MLS threshold-only additions (AUD)',value:0,min:0,hint:'Enter threshold-only additions such as reportable super contributions, total net investment losses and exempt foreign employment income. Do not include reportable fringe benefits here.',...sharedMoney},
      {id:'mls-base-additions',label:'Reportable fringe benefits and family trust distribution tax amount (AUD)',value:0,min:0,hint:'These amounts are included in both the MLS threshold test and the surcharge calculation base.',...sharedMoney},
      {id:'partner-income',label:'Partner’s full MLS threshold-test income (AUD)',value:0,min:0,hint:'Enter your partner’s taxable income plus their relevant MLS additions, including reportable fringe benefits, reportable super contributions and net investment losses.',...sharedMoney},
      {id:'mls-children',label:'Number of dependent children (including the first)',value:0,min:0,max:20,step:1,hint:'The family threshold increases by $1,500 for each dependent child after the first.'},
      {id:'help',label:'Include a HELP or study loan repayment estimate',type:'checkbox',checked:false,hint:'Uses 2026–27 ATO marginal repayment bands on repayment income.'},
      {id:'help-fringe-benefits',label:'Reportable fringe benefits (annual, AUD)',value:0,min:0,max:1000000,step:'0.01',hint:'Include reportable fringe benefits from your income statement.',...sharedMoney},
      {id:'help-net-investment-loss',label:'Total net investment loss (annual, AUD)',value:0,min:0,max:1000000,step:'0.01',hint:'Include net rental and other net investment losses.',...sharedMoney},
      {id:'help-reportable-super',label:'Reportable super contributions (annual, AUD)',value:0,min:0,max:1000000,step:'0.01',hint:'Include reportable employer and deductible personal super contributions.',...sharedMoney},
      {id:'help-exempt-foreign',label:'Exempt foreign employment income (annual, AUD)',value:0,min:0,max:1000000,step:'0.01',hint:'Include exempt foreign employment income where relevant.',...sharedMoney}
    ]); break;
    case 'ftb': add([
      {id:'family-type',label:'Are you a single parent/carer or part of a couple?',type:'select',value:'single',options:[{value:'single',label:'Single parent or carer'},{value:'partnered',label:'Couple (partnered parents or carers)'}],hint:'For couples to get Part B, the youngest child must be under 13.'},
      {id:'children-young',label:'Eligible children aged 0–12',value:1,min:0,max:20,step:1,required:true,hint:'Enter the number of eligible children in this age band.'},
      {id:'children-older',label:'Eligible children aged 13–15, or 16–19 in full-time secondary study',value:0,min:0,max:20,step:1,required:true,hint:'Do not include a child aged 16–19 unless they meet the full-time secondary study conditions.'},
      {id:'family-income',label:'Your annual adjusted taxable income (AUD)',value:65000,min:0,max:10000000,step:'0.01',hint:'Use the adjusted taxable income amount used by Services Australia.',required:true},
      {id:'primary-income',label:'Your annual adjusted taxable income (AUD)',value:65000,min:0,max:10000000,step:'0.01',hint:'Your income and your partner’s are added together automatically for Part A.',required:true},
      {id:'secondary-income',label:'Partner’s annual adjusted taxable income (AUD)',value:0,min:0,max:10000000,step:'0.01',hint:'Enter 0 if your partner has no income. For Part B, the calculator works out which of you earns less.',required:true},
      {id:'care',label:'Your percentage of care for every child (%)',value:100,min:0,max:100,step:'1',hint:'Used for all children unless you enter separate percentages below. The official shared-care scale is applied.'},
      {id:'care-by-child',label:'Separate care percentages (optional)',type:'textarea',value:'',full:true,placeholder:'Example: 60, 40, 75',hint:'Enter one percentage per child, from youngest to oldest, separated by commas. Leave blank to use the same care percentage for every child.'},
      {id:'youngest',label:'Age of youngest child for Part B',type:'select',value:'under5',options:[{value:'under5',label:'0–4 years'},{value:'5to12',label:'5–12 years'},{value:'13to15',label:'13–15 years'},{value:'16to18',label:'16–18 years'},{value:'none',label:'No eligible child for Part B'}]},
      {id:'youngest-study',label:'My youngest child aged 16–18 is in full-time secondary school',type:'checkbox',checked:false,hint:'This study condition is relevant to single-parent eligibility for older children.'},
      {id:'partb',label:'Include an estimated FTB Part B amount',type:'checkbox',checked:true,hint:'Single and partnered families have different age and income tests. Check eligibility with Services Australia.'}
    ]); break;
    case 'cgt': add([
      {id:'proceeds',label:'Capital proceeds from the sale (AUD)',value:150000,min:0,max:100000000,step:'0.01',required:true},
      {id:'cost-base',label:'Asset cost base (AUD)',value:100000,min:0,max:100000000,step:'0.01',hint:'Include eligible acquisition, ownership and improvement costs in your cost-base calculation.',required:true},
      {id:'losses',label:'Capital losses available to offset gains (AUD)',value:0,min:0,max:100000000,step:'0.01',hint:'Enter current-year and carried-forward losses that are available under the tax rules.'},
      {id:'other-gains',label:'Other capital gains before discounts and losses (AUD)',value:0,min:0,max:100000000,step:'0.01',hint:'Only include gains eligible for the same CGT discount. This simplified tool applies one discount setting to the combined net gain.'},
      {id:'income',label:'Other annual taxable income (AUD)',value:85000,min:0,max:10000000,step:'0.01',hint:'Used to estimate the extra tax caused by the net capital gain.',required:true},
      {id:'discount',label:'I may qualify for the 50% CGT discount',type:'checkbox',checked:true,hint:'For example, an Australian resident individual who owned the asset for at least 12 months.'}
    ]); break;
  }
}


function getFormData(){
  const data={};
  fieldsBox.querySelectorAll('input, select, textarea').forEach(el=>{
    data[el.id]=el.type==='checkbox'?el.checked:el.value;
  });
  if(tool==='business-days')data.autoHolidayDates=autoHolidayDates;
  return data;
}
function escapeHtml(value){
  return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function formatValue(value,unit='money'){
  if(typeof value!=='number') return escapeHtml(value);
  if(unit==='number'||unit==='hours') return escapeHtml(plainNumber.format(value));
  return escapeHtml(money.format(value));
}
function render(r){
  lastResult=r;
  $('#tool-placeholder').hidden=true;
  $('#tool-result-content').hidden=false;
  $('#tool-result-label').textContent=r.label;
  $('#tool-result-value').textContent=r.unit==='hours'?`${plainNumber.format(r.value)} hours`:r.unit==='number'?plainNumber.format(r.value):money.format(r.value);
  $('#tool-result-summary').textContent=r.summary;
  $('#tool-breakdown').innerHTML=r.rows.map(item=>`<div class="tool-breakdown-row${item.total?' total':''}${typeof item.value==='string'&&item.value.length>16?' long':''}"><span>${escapeHtml(item.label)}</span><strong>${formatValue(item.value,r.unit==='number'?'number':'money')}</strong></div>`).join('');
  $('#tool-notes').innerHTML=r.notes.map(n=>`<li>${escapeHtml(n)}</li>`).join('');
}
// Keep the "youngest child" choice in step with the child counts.
function matchYoungestToChildren(){
  const select=document.getElementById('youngest');
  if(!select)return;
  const young=Math.floor(Number(document.getElementById('children-young')?.value)||0);
  const older=Math.floor(Number(document.getElementById('children-older')?.value)||0);
  const allowed=young>0?['under5','5to12','none']:older>0?['13to15','16to18','none']:null;
  [...select.options].forEach(o=>{o.disabled=Boolean(allowed)&&!allowed.includes(o.value);});
  if(allowed&&!allowed.includes(select.value))select.value=allowed[0];
}
function updateConditionalFields(){
  const hasMlsControls=['income-tax','tax-refund'].includes(tool);
  const mlsOn=hasMlsControls&&Boolean(document.getElementById('use-mls')?.checked);
  ['mls-type','mls-additions','mls-base-additions'].forEach(id=>{const el=document.getElementById(id);if(el)el.closest('.tool-field').hidden=!mlsOn;});
  const family=mlsOn&&document.getElementById('mls-type')?.value==='family';
  ['partner-income','mls-children'].forEach(id=>{const el=document.getElementById(id);if(el)el.closest('.tool-field').hidden=!family;});
  const standardOn=Boolean(document.getElementById('standard-deduction')?.checked);
  const labour=document.getElementById('labour-income');
  if(labour)labour.closest('.tool-field').hidden=!standardOn;
  const helpOn=Boolean(document.getElementById('help')?.checked);
  ['help-fringe-benefits','help-net-investment-loss','help-reportable-super','help-exempt-foreign'].forEach(id=>{const el=document.getElementById(id);if(el)el.closest('.tool-field').hidden=!helpOn;});
  const isFtb=tool==='ftb';
  if(isFtb){
    const partb=Boolean(document.getElementById('partb')?.checked);
    const partnered=document.getElementById('family-type')?.value==='partnered';
    ['primary-income','secondary-income'].forEach(id=>{const el=document.getElementById(id);if(el)el.closest('.tool-field').hidden=!partnered;});
    const familyIncome=document.getElementById('family-income');
    if(familyIncome)familyIncome.closest('.tool-field').hidden=partnered;
    matchYoungestToChildren();
    const youngest=document.getElementById('youngest');
    if(youngest)youngest.closest('.tool-field').hidden=!partb;
    const study=document.getElementById('youngest-study');
    if(study)study.closest('.tool-field').hidden=!partb||partnered||youngest?.value!=='16to18';
  }
}
function visibleInvalidField(){
  const controls=[...form.querySelectorAll('input,select,textarea')];
  return controls.find(el=>!el.disabled&&!el.closest('.tool-field[hidden]')&&!el.closest('.tool-check[hidden]')&&!el.checkValidity());
}
function clearResultForError(message,invalid=null){
  lastResult=null;
  $('#tool-result-content').hidden=true;
  $('#tool-placeholder').hidden=false;
  $('#tool-placeholder').textContent=message;
  $('#tool-placeholder').setAttribute('role','alert');
  $('#tool-placeholder').setAttribute('aria-live','assertive');
  $('#tool-copy')?.setAttribute('disabled','');
  if(invalid)invalid.setAttribute('aria-invalid','true');
}
function recalc(){
  updateConditionalFields();
  const invalid=visibleInvalidField();
  if(invalid){clearResultForError(`Please check ${invalid.labels?.[0]?.textContent||invalid.id||'the highlighted field'}. Enter a valid value before calculating.`,invalid);return;}
  try{
    render(calculateTool(tool,getFormData()));
    $('#tool-placeholder').removeAttribute('role');$('#tool-placeholder').removeAttribute('aria-live');
    $('#tool-copy')?.removeAttribute('disabled');
    form.querySelectorAll('[aria-invalid="true"]').forEach(el=>el.removeAttribute('aria-invalid'));
  }catch(err){clearResultForError(err.message||'Please check the values and try again.');}
}
function copy(){
  if(!lastResult)return;
  const result=lastResult.unit==='hours'?`${plainNumber.format(lastResult.value)} hours`:lastResult.unit==='number'?plainNumber.format(lastResult.value):money.format(lastResult.value);
  const details=lastResult.rows.map(item=>`${item.label}: ${typeof item.value==='number'?money.format(item.value):item.value}`);
  const text=[`Aussie Calculator — ${lastResult.label}`,`Result: ${result}`,lastResult.summary,...details,...lastResult.notes].join('\n');
  if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(()=>toast('Result copied')).catch(()=>fallbackCopy(text));}else fallbackCopy(text);
}
function fallbackCopy(text){const ta=document.createElement('textarea');ta.value=text;document.body.append(ta);ta.select();document.execCommand('copy');ta.remove();toast('Result copied');}
function toast(message){const t=document.createElement('div');t.textContent=message;t.style.cssText='position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#122d43;color:#fff;padding:10px 16px;border-radius:30px;z-index:100;font-size:14px';document.body.append(t);setTimeout(()=>t.remove(),1800);}

async function loadStatePublicHolidays(){
  if(tool!=='business-days')return;
  const status=document.getElementById('holiday-load-status');
  const state=document.getElementById('holiday-state')?.value;
  const start=document.getElementById('start')?.value;
  const end=document.getElementById('end')?.value;
  const token=++holidayRequestToken;
  autoHolidayDates=[];
  if(!state){if(status)status.textContent='Select a state or territory to load its public holidays. You can still enter dates manually.';recalc();return;}
  if(!start||!end||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)){
    if(status)status.textContent='Enter a valid date range to load the matching public holidays.';recalc();return;
  }
  const firstYear=Number(start.slice(0,4)),lastYear=Number(end.slice(0,4));
  if(lastYear<firstYear||lastYear-firstYear>5){if(status)status.textContent='Automatic loading supports date ranges up to 6 calendar years. Add the relevant dates manually for wider ranges.';recalc();return;}
  if(status)status.textContent='Loading state and territory public holidays…';
  try{
    const years=[];for(let year=firstYear;year<=lastYear;year++)years.push(year);
    const records=await Promise.all(years.map(async year=>{
      const key=`${state}-${year}`;
      if(holidayCache.has(key))return holidayCache.get(key);
      const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),10000);let response;try{response=await fetch(`https://nagerholidays.com/api/v4/Holidays/AU/${year}`,{headers:{Accept:'application/json'},signal:controller.signal});}finally{window.clearTimeout(timeout);}
      if(!response.ok)throw new Error(`Holiday calendar returned ${response.status}`);
      const list=await response.json();
      if(!Array.isArray(list))throw new Error('Holiday calendar response was not valid.');
      const code=holidaySubdivision[state];
      const selected=list.filter(item=>Array.isArray(item.holidayTypes)&&item.holidayTypes.includes('Public'))
        .filter(item=>item.nationalHoliday===true||(Array.isArray(item.subdivisionCodes)&&item.subdivisionCodes.includes(code)))
        .filter(item=>item.date&& !/christmas eve|new year.?s eve/i.test(item.name||''))
        .map(item=>item.date);
      holidayCache.set(key,selected);
      return selected;
    }));
    if(token!==holidayRequestToken)return;
    autoHolidayDates=[...new Set(records.flat())].sort();
    if(status)status.textContent=`Loaded ${autoHolidayDates.length} state-wide public holiday date(s) for ${state}. Add any local or regional holidays below.`;
  }catch(error){
    if(token!==holidayRequestToken)return;
    autoHolidayDates=[];
    if(status)status.textContent='Automatic holiday loading is unavailable right now. Enter the dates manually below; your calculator still works.';
  }
  recalc();
}

if(form&&fieldsBox){
  buildFields();
  if(tool==='business-days'){
    const status=document.createElement('p');status.id='holiday-load-status';status.className='holiday-load-status';status.setAttribute('aria-live','polite');status.textContent='Select a state or territory to load its public holidays.';
    const stateField=document.getElementById('holiday-state')?.closest('.tool-field');
    stateField?.append(status);
    ['holiday-state','start','end'].forEach(id=>document.getElementById(id)?.addEventListener('change',loadStatePublicHolidays));
    loadStatePublicHolidays();
  }

  form.addEventListener('submit',e=>{e.preventDefault();updateConditionalFields();const invalid=visibleInvalidField();if(invalid){invalid.reportValidity();invalid.focus();clearResultForError('Please correct the highlighted field before calculating.',invalid);return;}recalc();$('#tool-output').scrollIntoView({behavior:'smooth',block:'nearest'});});
  form.addEventListener('reset',()=>{setTimeout(()=>{if(tool==='business-days')loadStatePublicHolidays();else recalc();},0);});
  form.addEventListener('input',recalc);
  form.addEventListener('change',recalc);
  $('#tool-copy')?.addEventListener('click',copy);
  $('#tool-print')?.addEventListener('click',()=>window.print());
  recalc();
}
