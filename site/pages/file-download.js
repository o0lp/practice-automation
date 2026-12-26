import { byId, h, on, say, wait } from '/assets/site.js';

function save(name) {
  const url = URL.createObjectURL(new Blob([byId('content').value], { type: 'text/plain' }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  say('download-status', `Saved ${name}.`);
}
on('download-text', 'click', () => save('from-browser.txt'));
on('download-slow', 'click', async ({ target }) => {
  target.disabled = true;
  say('download-status', 'Preparing…');
  await wait(3000);
  save('slow.txt');
  target.disabled = false;
});
