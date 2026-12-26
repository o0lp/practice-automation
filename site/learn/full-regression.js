import { $, byId, h, saved } from '/assets/site.js';

const KEY = 'coverage';
const covered = saved.get(KEY, {});
const { pages } = await (await fetch('/catalog.json')).json();
const group = $('#tracker-group');
const names = Object.fromEntries([...new Set(pages.map((page) => page.category))].map((id) => [id, byId(`nav-${id}-summary`).textContent]));
group.append(...Object.entries(names).map(([value, label]) => h('option', { value, 'data-testid': 'tracker-group-option' }, label)));

function total() {
  const count = (suite) => pages.filter((page) => covered[page.slug]?.includes(suite)).length;
  $('#tracker-total').textContent = `Regression: ${count('regression')} of ${pages.length} pages. Smoke: ${count('smoke')}.`;
}
function box(page, suite) {
  const input = h('input', { type: 'checkbox', 'data-testid': `tracker-${suite}`, 'aria-label': `${page.title}, ${suite}` });
  input.checked = Boolean(covered[page.slug]?.includes(suite));
  input.addEventListener('change', () => {
    covered[page.slug] = (covered[page.slug] ?? []).filter((each) => each !== suite).concat(input.checked ? suite : []);
    saved.set(KEY, covered);
    total();
  });
  return h('td', { 'data-testid': `tracker-${suite}-cell` }, input);
}
function draw() {
  $('#tracker-rows').replaceChildren(...pages.filter((page) => !group.value || page.category === group.value).map((page) => h('tr', { 'data-testid': 'tracker-row' },
    h('td', { 'data-testid': 'tracker-page' }, h('a', { href: page.path, 'data-testid': 'tracker-link' }, page.title)),
    h('td', { 'data-testid': 'tracker-tests', class: 'number' }, String(page.scenarios.length)), box(page, 'smoke'), box(page, 'regression'))));
}
group.addEventListener('change', draw);
$('#tracker-download').addEventListener('click', () => {
  const quote = (text) => `"${text.replaceAll('"', '""')}"`;
  const lines = pages.flatMap((page) => page.scenarios.map((scenario) => [page.title, page.path, scenario, covered[page.slug]?.includes('smoke') ? 'yes' : 'no', covered[page.slug]?.includes('regression') ? 'yes' : 'no'].map(quote).join(',')));
  const url = URL.createObjectURL(new Blob([['Page,Address,Suggested test,Page in smoke,Page in regression', ...lines].join('\r\n')], { type: 'text/csv' }));
  h('a', { href: url, download: 'coverage.csv' }).click();
  URL.revokeObjectURL(url);
});
draw();
total();
