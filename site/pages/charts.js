import { $, $$, byId, h, on, say } from '/assets/site.js';

const WEEKS = { this: [['Mon', 12], ['Tue', 18], ['Wed', 9], ['Thu', 22], ['Fri', 27]], last: [['Mon', 8], ['Tue', 11], ['Wed', 15], ['Thu', 13], ['Fri', 20]] };
let week = 'this';
const [WIDTH, GAP, BASE] = [44, 18, 150];
const bars = () => WEEKS[week].map(([day, orders], i) => ({ day, orders, x: 12 + i * (WIDTH + GAP), y: BASE - orders * 5, height: orders * 5 }));
const svg = (tag, attributes, text) => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text) element.textContent = text;
  return element;
};
const pick = ({ day, orders }) => say('chart-result', `${day}: ${orders} orders`);

function draw() {
  const style = getComputedStyle(document.documentElement);
  const [accent, ink] = ['--accent', '--ink'].map((name) => style.getPropertyValue(name));
  byId('svg-chart').replaceChildren(...bars().flatMap((bar) => {
    const rect = svg('rect', { x: bar.x, y: bar.y, width: WIDTH, height: bar.height, fill: accent, tabindex: 0, role: 'button', 'aria-label': `${bar.day}: ${bar.orders} orders`, 'data-testid': `bar-${bar.day}`, 'data-value': bar.orders });
    rect.addEventListener('mouseenter', () => { byId('chart-tooltip').hidden = false; say('chart-tooltip', `${bar.day}: ${bar.orders} orders`); });
    rect.addEventListener('mouseleave', () => { byId('chart-tooltip').hidden = true; });
    rect.addEventListener('click', () => pick(bar));
    rect.addEventListener('keydown', ({ key }) => { if (key === 'Enter') pick(bar); });
    return [rect, svg('text', { x: bar.x + WIDTH / 2, y: BASE + 18, 'text-anchor': 'middle', fill: ink, 'font-size': 13 }, bar.day)];
  }));
  const pen = byId('canvas-chart').getContext('2d');
  pen.clearRect(0, 0, 320, 180);
  pen.textAlign = 'center';
  pen.font = '13px system-ui';
  for (const bar of bars()) {
    pen.fillStyle = accent;
    pen.fillRect(bar.x, bar.y, WIDTH, bar.height);
    pen.fillStyle = ink;
    pen.fillText(bar.day, bar.x + WIDTH / 2, BASE + 18);
  }
  $('tbody', byId('chart-table')).replaceChildren(...bars().map(({ day, orders }) => h('tr', { 'data-testid': 'chart-row' }, h('td', { 'data-testid': 'chart-day' }, day), h('td', { class: 'number', 'data-testid': 'chart-orders' }, String(orders)))));
}
on('canvas-chart', 'click', ({ offsetX, offsetY }) => {
  const bar = bars().find(({ x, y }) => offsetX >= x && offsetX <= x + WIDTH && offsetY >= y && offsetY <= BASE);
  if (bar) pick(bar);
});
on('new-data', 'click', ({ target }) => { week = week === 'this' ? 'last' : 'this'; target.textContent = week === 'this' ? 'Show last week' : 'Show this week'; draw(); });
$('#theme-toggle').addEventListener('click', draw);
draw();
