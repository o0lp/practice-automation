import { $, byId, h, on, say } from '/assets/site.js';

on('volume', 'input', ({ target }) => say('volume-result', target.value));

const handle = byId('handle');
const track = byId('track');
const [MIN, MAX] = [10, 30];
function setTemperature(value) {
  const next = Math.min(MAX, Math.max(MIN, Math.round(value)));
  handle.setAttribute('aria-valuenow', next);
  handle.style.left = `${((next - MIN) / (MAX - MIN)) * 100}%`;
  say('temperature', `${next} °C`);
}
handle.addEventListener('pointerdown', (event) => handle.setPointerCapture(event.pointerId));
handle.addEventListener('pointermove', (event) => {
  if (!handle.hasPointerCapture(event.pointerId)) return;
  const { left, width } = track.getBoundingClientRect();
  setTemperature(MIN + ((event.clientX - left) / width) * (MAX - MIN));
});
handle.addEventListener('keydown', (event) => {
  const now = Number(handle.getAttribute('aria-valuenow'));
  const next = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, Home: MIN, End: MAX }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  setTemperature(next);
});

let guests = 1;
function step(by) {
  guests = Math.min(5, Math.max(1, guests + by));
  say('guests', guests);
  byId('fewer').disabled = guests === 1;
  byId('more').disabled = guests === 5;
}
on('fewer', 'click', () => step(-1));
on('more', 'click', () => step(1));
step(0);

on('paint', 'input', ({ target }) => { byId('swatch').style.background = target.value; say('paint-result', target.value); });

$('#stars').append(...[1, 2, 3, 4, 5].map((stars) => h('label', { class: 'choice', 'data-testid': `star-${stars}-label` },
  h('input', { type: 'radio', name: 'stars', value: stars, 'data-testid': `star-${stars}`, onchange: () => say('rating-result', `${stars} out of 5`) }), `${stars} ★`)));
