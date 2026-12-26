import { byId, h, on, say, wait } from '/assets/site.js';

window.addEventListener('message', ({ origin, data }) => { if (origin === location.origin && data?.from) say('frame-result', `Message from ${data.from}: ${data.text}`); });
on('load-frame', 'click', async ({ target }) => {
  target.disabled = true;
  await wait(1500);
  byId('late-area').replaceChildren(h('iframe', { src: '/frames/child.html?name=late', title: 'Late frame', 'data-testid': 'late-frame' }));
});
