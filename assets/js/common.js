// Site-wide search and "carry my amount to the next calculator" links.
import { SEARCH_INDEX } from './search-index.js';

const toggle = document.getElementById('search-toggle');
if (toggle) {
  const panel = document.createElement('div');
  panel.className = 'site-search';
  panel.hidden = true;
  panel.innerHTML = '<div class="container"><input type="search" aria-label="Search this site" placeholder="Try: 80000 after tax, HECS, annual leave…"><ul></ul></div>';
  document.querySelector('.site-header').append(panel);
  const input = panel.querySelector('input');
  const list = panel.querySelector('ul');
  const render = () => {
    const words = input.value.toLowerCase().replace(/[$,]/g, '').split(/\s+/).filter(Boolean);
    const found = SEARCH_INDEX.filter(([title, url, extra]) => words.every((w) => `${title} ${extra}`.toLowerCase().replace(/[$,]/g, '').includes(w))).slice(0, 8);
    list.replaceChildren(...found.map(([title, url]) => { const li = document.createElement('li'); const a = document.createElement('a'); a.href = url; a.textContent = title; li.append(a); return li; }));
    if (!found.length) list.innerHTML = '<li>No match. Try a shorter word.</li>';
  };
  const set = (open) => { panel.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); if (open) { render(); input.focus(); } };
  toggle.addEventListener('click', () => set(panel.hidden));
  input.addEventListener('input', render);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); toggle.focus(); } });
}

// data-carry="targetField:sourceElementId" copies the current value into the next calculator.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-carry]');
  if (!link) return;
  const [target, source] = link.dataset.carry.split(':');
  const value = document.getElementById(source)?.value;
  if (value) link.href = `${link.getAttribute('href').split('#')[0]}#${new URLSearchParams({ [target]: value })}`;
});
