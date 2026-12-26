import { $$, byId, h, on, say } from '/assets/site.js';

for (const id of ['date', 'time', 'datetime', 'month']) on(id, 'change', ({ target }) => say('native-result', `${target.labels[0].textContent}: ${target.value}`));

const calendar = byId('calendar');
const opener = byId('open-calendar');
const today = new Date();
let shown = new Date(today.getFullYear(), today.getMonth(), 1);
const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function toggle(open) {
  calendar.hidden = !open;
  opener.setAttribute('aria-expanded', String(open));
}
function draw() {
  say('calendar-title', shown.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
  const length = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
  const days = Array.from({ length }, (_, i) => new Date(shown.getFullYear(), shown.getMonth(), i + 1));
  byId('days').replaceChildren(
    ...['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((name) => h('span', { 'data-testid': 'weekday' }, name)),
    ...Array.from({ length: shown.getDay() }, () => h('span')),
    ...days.map((day) => h('button', {
      type: 'button', 'data-testid': 'day', 'data-date': iso(day), disabled: day.getDay() % 6 === 0,
      'aria-label': day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
      onclick: () => { byId('delivery').value = iso(day); toggle(false); opener.focus(); },
    }, String(day.getDate()))),
  );
}
const move = (by) => { shown = new Date(shown.getFullYear(), shown.getMonth() + by, 1); draw(); };
opener.addEventListener('click', () => toggle(calendar.hidden));
on('previous-month', 'click', () => move(-1));
on('next-month', 'click', () => move(1));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') toggle(false); });
draw();

const range = ['check-in', 'check-out'].map((id) => byId(id));
for (const input of range) input.addEventListener('change', () => {
  const [from, to] = range.map((field) => Date.parse(field.value));
  const nights = Math.round((to - from) / 86_400_000);
  say('nights', Number.isNaN(nights) ? 'Choose both dates.' : nights < 1 ? 'Check-out must be after check-in.' : `${nights} ${nights === 1 ? 'night' : 'nights'}`);
});
