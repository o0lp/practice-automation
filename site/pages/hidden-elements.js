import { $$, byId, h, on } from '/assets/site.js';

const holder = byId('hideable');
const removed = byId('way-removed');
const curtain = h('span', { class: 'curtain', 'aria-hidden': 'true' });
let hidden = false;
on('toggle-hidden', 'click', ({ target }) => {
  hidden = !hidden;
  for (const button of $$('[data-way]', holder)) button.classList.toggle(`hide-${button.dataset.way}`, hidden);
  if (hidden) { removed.remove(); byId('way-covered').after(curtain); } else { holder.prepend(removed); removed.className = ''; curtain.remove(); }
  target.textContent = hidden ? 'Show the buttons' : 'Hide the buttons';
});
