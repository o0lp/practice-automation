import { $$, byId, on, say } from '/assets/site.js';

for (const link of $$('.menu a')) link.addEventListener('click', (event) => { event.preventDefault(); say('menu-result', `You chose ${link.textContent.replace(' ›', '')}.`); });

const menu = byId('context-menu');
on('file', 'contextmenu', (event) => {
  event.preventDefault();
  menu.hidden = false;
  menu.style.left = `${event.clientX}px`;
  menu.style.top = `${event.clientY}px`;
  menu.querySelector('button').focus();
});
for (const item of $$('button', menu)) item.addEventListener('click', () => { say('context-result', `You chose ${item.textContent}.`); menu.hidden = true; });
document.addEventListener('click', ({ target }) => { if (!menu.contains(target)) menu.hidden = true; });
document.addEventListener('keydown', ({ key }) => { if (key === 'Escape') menu.hidden = true; });
