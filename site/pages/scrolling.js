import { byId, h, on, say } from '/assets/site.js';

on('corner-button', 'click', () => say('corner-result', 'You found the corner.'));
byId('strip').append(...Array.from({ length: 12 }, (_, i) => h('div', { class: 'tile', 'data-testid': `strip-${i + 1}` }, `Card ${i + 1}`)));
const terms = byId('terms-text');
terms.append(...Array.from({ length: 12 }, (_, i) => h('p', { 'data-testid': 'terms-line' }, `${i + 1}. These terms are made up and mean nothing.`)));
terms.addEventListener('scroll', () => { if (terms.scrollTop + terms.clientHeight >= terms.scrollHeight - 2) byId('agree').disabled = false; });
on('agree', 'click', () => say('agree-result', 'You agreed to nothing.'));
on('to-top', 'click', () => scrollTo({ top: 0 }));
