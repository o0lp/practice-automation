import { byId, h, on, say, wait } from '/assets/site.js';

on('show-hidden', 'click', async ({ target }) => {
  target.disabled = true;
  byId('hidden-message').hidden = true;
  byId('spinner-hidden').hidden = false;
  await wait(2000);
  byId('spinner-hidden').hidden = true;
  byId('hidden-message').hidden = false;
  target.disabled = false;
});
on('add-new', 'click', async ({ target }) => {
  target.disabled = true;
  byId('new-area').replaceChildren(h('div', { class: 'spinner', 'data-testid': 'spinner-new', role: 'status', 'aria-label': 'Loading' }));
  await wait(2000);
  byId('new-area').replaceChildren(h('p', { class: 'notice', 'data-testid': 'new-message' }, 'I was just added.'));
  target.disabled = false;
});
const checkbox = byId('checkbox-area').firstElementChild;
on('toggle-checkbox', 'click', async ({ target }) => {
  target.disabled = true;
  say('checkbox-status', 'Working…');
  await wait(1500);
  const removing = checkbox.isConnected;
  if (removing) checkbox.remove(); else byId('checkbox-area').append(checkbox);
  target.textContent = removing ? 'Add' : 'Remove';
  say('checkbox-status', removing ? 'It’s gone.' : 'It’s back.');
  target.disabled = false;
});
on('random-start', 'click', async () => { say('random-result', 'Waiting…'); await wait(1000 + Math.random() * 4000); say('random-result', 'Done.'); });
on('never-start', 'click', () => byId('never-area').replaceChildren(h('div', { class: 'spinner', 'data-testid': 'spinner-never', role: 'status', 'aria-label': 'Loading' })));
