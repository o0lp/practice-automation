import { byId, h, on, say, wait } from '/assets/site.js';

function redraw() {
  byId('redrawn').replaceChildren(...['Apples', 'Bread', 'Cheese'].map((name) => h('button', { type: 'button', class: 'plain', 'data-testid': `pick-${name}`, onclick: () => say('redrawn-result', `You picked ${name}.`) }, name)));
}
redraw();
setInterval(redraw, 1000);

const mover = byId('mover');
on('move-start', 'click', () => { mover.classList.remove('moving'); void mover.offsetWidth; mover.classList.add('moving'); say('mover-result', 'Not caught'); });
mover.addEventListener('animationend', () => mover.classList.remove('moving'));
mover.addEventListener('click', () => say('mover-result', mover.classList.contains('moving') ? 'Caught while moving.' : 'Caught standing still.'));

on('price-start', 'click', async ({ target }) => {
  target.disabled = true;
  for (let price = 80; price <= 100; price += 2) { say('price', price); await wait(250); }
  target.disabled = false;
});
on('settle-start', 'click', async ({ target }) => {
  target.disabled = true;
  for (const text of ['Load', 'Loading', 'Loading prices', 'Almost there', 'Final price: $42.00']) { say('settling', text); await wait(500); }
  target.disabled = false;
});
on('log-start', 'click', async ({ target }) => {
  target.disabled = true;
  byId('log').replaceChildren();
  for (let entry = 1; entry <= 8; entry++) { byId('log').append(h('li', { 'data-testid': 'log-entry' }, `Entry ${entry}`)); await wait(300); }
  target.disabled = false;
});
