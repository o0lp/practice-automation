import { on, say } from '/assets/site.js';

window.addEventListener('message', ({ origin, data }) => { if (origin === location.origin && data?.from) say('window-result', `Message from ${data.from}: ${data.text}`); });
on('open-window', 'click', () => {
  const child = open('/frames/child.html?name=window', 'child', 'width=420,height=360');
  const timer = setInterval(() => { if (!child || child.closed) { clearInterval(timer); say('window-result', 'The window was closed.'); } }, 300);
});
on('open-two', 'click', () => { open('/frames/child.html?name=first'); open('/frames/child.html?name=second'); });
