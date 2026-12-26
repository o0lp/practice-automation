import { byId, on, say, wait } from '/assets/site.js';

on('click', 'click', () => say('click-result', 'You clicked.'));
on('double-click', 'dblclick', () => say('click-result', 'You double-clicked.'));
on('right-click', 'contextmenu', (event) => { event.preventDefault(); say('click-result', 'You right-clicked.'); });

let timer;
on('long-press', 'pointerdown', () => { timer = setTimeout(() => say('click-result', 'You held the button.'), 1000); });
for (const type of ['pointerup', 'pointerleave']) on('long-press', type, () => clearTimeout(timer));

on('start-enable', 'click', async () => {
  const button = byId('enabled-later');
  button.disabled = true;
  say('enabled-result', 'Waiting…');
  await wait(2000);
  button.disabled = false;
  say('enabled-result', 'Ready.');
});
on('enabled-later', 'click', () => say('enabled-result', 'You waited and clicked.'));

on('start-cover', 'click', async () => { byId('cover').hidden = false; await wait(2000); byId('cover').hidden = true; });
on('covered', 'click', () => say('covered-result', 'You reached the button.'));

let orders = 0;
on('submit-once', 'click', async ({ target }) => {
  target.disabled = true;
  await wait(800);
  say('submit-result', `Orders placed: ${++orders}`);
  target.disabled = false;
});
