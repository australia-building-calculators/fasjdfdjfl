// Small usability helpers shared by the calculator pages.
const form = document.querySelector('#tool-form, #pay-form');
if (form) {
  const panel = document.querySelector('#tool-output, #results');
  const value = document.querySelector('#tool-result-value, #take-home-main');
  const label = document.querySelector('#tool-result-label, #take-home-label');
  const content = document.querySelector('#tool-result-content, #results-content');
  const controls = () => [...form.querySelectorAll('input, select, textarea')].filter((el) => el.type !== 'hidden' && (el.id || el.name));

  // 1. Result bar so people on phones see the answer while typing.
  const bar = document.createElement('button');
  bar.type = 'button';
  bar.className = 'result-bar';
  bar.innerHTML = '<span><small></small><strong></strong></span><span>Details ↓</span>';
  document.body.append(bar);
  document.body.classList.add('has-result-bar');
  bar.addEventListener('click', () => panel.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  let inView = false;
  const refresh = () => {
    bar.querySelector('small').textContent = label.textContent;
    bar.querySelector('strong').textContent = value.textContent;
    bar.classList.toggle('show', !inView && !content.hidden);
  };
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; refresh(); }).observe(panel);
  new MutationObserver(refresh).observe(panel, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  value.setAttribute('aria-live', 'polite');

  // 2. Readable amount under large dollar inputs (85000 -> $85,000).
  const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 2 });
  const isMoney = (el) => el.type === 'number' && (/AUD|\$|pay amount/i.test(el.labels?.[0]?.textContent || '') || el.previousElementSibling?.textContent === '$' || el.id === 'pay-amount');
  const previews = () => controls().filter(isMoney).forEach((el) => {
    const host = el.closest('.field, .tool-field');
    let out = host.querySelector('.amount-preview');
    if (!out) { out = document.createElement('span'); out.className = 'amount-preview'; host.append(out); }
    out.textContent = Number(el.value) >= 1000 ? money.format(Number(el.value)) : '';
  });
  form.addEventListener('input', previews);
  form.addEventListener('reset', () => setTimeout(previews, 0));

  // 3. Shareable link. Inputs sit after "#", which browsers do not send to the server.
  const key = (el) => (el.type === 'radio' ? el.name : el.id);
  const shareLink = () => {
    const params = new URLSearchParams();
    controls().forEach((el) => {
      if (el.type === 'radio' && !el.checked) return;
      params.set(key(el), el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value);
    });
    return `${location.origin}${location.pathname}#${params}`;
  };
  const restore = () => {
    if (!location.hash.includes('=')) return;
    const params = new URLSearchParams(location.hash.slice(1));
    controls().forEach((el) => {
      if (!params.has(key(el))) return;
      const saved = params.get(key(el));
      if (el.type === 'checkbox') el.checked = saved === '1';
      else if (el.type === 'radio') el.checked = el.value === saved;
      else el.value = saved;
      if (el.type !== 'radio' || el.checked) {
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  };
  const actions = document.querySelector('.tool-result-actions, .result-actions');
  window.aussieShareLink = shareLink;
  // The salary page's own Share button already includes this link.
  if (actions && !document.getElementById('share-results')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Copy link with my inputs';
    button.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(shareLink()); button.textContent = 'Link copied'; }
      catch { window.prompt('Copy this link', shareLink()); }
      setTimeout(() => { button.textContent = 'Copy link with my inputs'; }, 2000);
    });
    actions.append(button);
  }
  restore();
  previews();
  refresh();
}
