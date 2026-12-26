import { api, byId, h, on, say } from '/assets/site.js';

on('freeze', 'click', () => { const start = performance.now(); while (performance.now() - start < 1000); say('freeze-result', `Frozen for ${Math.round(performance.now() - start)} ms.`); });
on('shift', 'click', () => setTimeout(() => {
  byId('banner-area').replaceChildren(h('div', { class: 'notice warn', style: 'padding:3rem', 'data-testid': 'banner' }, 'A banner nobody made room for.'));
  say('shift-result', 'The banner is here.');
}, 1000));
on('add-many', 'click', () => {
  const start = performance.now();
  byId('many').replaceChildren(...Array.from({ length: 5000 }, (_, i) => h('div', { 'data-testid': 'many-item' }, `Element ${i + 1}`)));
  say('many-result', `Added in ${Math.round(performance.now() - start)} ms.`);
});
on('slow-request', 'click', async () => { const start = performance.now(); say('slow-result', 'Loading…'); await api('/delay/1000'); say('slow-result', `Took ${Math.round(performance.now() - start)} ms.`); });
