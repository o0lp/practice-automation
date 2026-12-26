import { $, api, byId, h, say } from '/assets/site.js';

const feed = byId('feed');
let page = 0;
let loading = false;
let done = false;
async function more() {
  if (loading || done) return;
  loading = true;
  say('feed-end', 'Loading…');
  const { data } = await api(`/employees?limit=20&page=${++page}`);
  $('ul', feed).append(...data.items.map((person) => h('li', { 'data-testid': 'feed-item' }, `${person.id}. ${person.firstName} ${person.lastName}`)));
  done = page >= data.pages;
  say('loaded', `${$('ul', feed).children.length} of ${data.total} loaded`);
  say('feed-end', done ? 'That’s everyone.' : '');
  loading = false;
}
feed.addEventListener('scroll', () => { if (feed.scrollTop + feed.clientHeight > feed.scrollHeight - 80) more(); });

const virtual = byId('virtual');
const HEIGHT = 48;
const ROWS = 10_000;
$('.spacer', virtual).style.height = `${ROWS * HEIGHT}px`;
function draw() {
  const first = Math.max(0, Math.floor(virtual.scrollTop / HEIGHT) - 2);
  const last = Math.min(ROWS, first + Math.ceil(virtual.clientHeight / HEIGHT) + 4);
  const list = $('ul', virtual);
  list.style.top = `${first * HEIGHT}px`;
  list.replaceChildren(...Array.from({ length: last - first }, (_, i) => h('li', { 'data-testid': 'virtual-row' }, `Row ${(first + i + 1).toLocaleString('en-US')}`)));
}
virtual.addEventListener('scroll', draw);
draw();
await more();
