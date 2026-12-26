import { byId, on, say } from '/assets/site.js';

const matches = (query) => matchMedia(query).matches;
function show() {
  say('layout', matches('(max-width: 600px)') ? 'Small layout' : matches('(max-width: 1000px)') ? 'Medium layout' : 'Large layout');
  say('viewport', `${innerWidth} × ${innerHeight}`);
  say('scheme', matches('(prefers-color-scheme: dark)') ? 'Dark' : 'Light');
  say('motion', matches('(prefers-reduced-motion: reduce)') ? 'Reduced' : 'Full');
  say('pointer', matches('(pointer: coarse)') ? 'Touch' : matches('(pointer: fine)') ? 'Mouse' : 'None');
  say('orientation', matches('(orientation: portrait)') ? 'Portrait' : 'Landscape');
}
window.addEventListener('resize', show);
for (const query of ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)', '(pointer: coarse)']) matchMedia(query).addEventListener('change', show);
on('menu-button', 'click', ({ target }) => target.setAttribute('aria-expanded', String(byId('demo-links').classList.toggle('open'))));
show();
