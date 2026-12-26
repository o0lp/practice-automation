import { $$, api, byId, h } from '/assets/site.js';

const VIEWS = {
  home: () => [h('h2', {}, 'Home'), h('p', {}, 'This view was here from the start.')],
  team: async () => {
    byId('view').replaceChildren(h('h2', {}, 'Team'), h('div', { class: 'spinner', role: 'status', 'aria-label': 'Loading' }));
    await api('/delay/1200');
    const { data } = await api('/employees?limit=3');
    return [h('h2', {}, 'Team'), h('ul', {}, ...data.items.map((person) => h('li', { 'data-testid': 'team-member' }, `${person.firstName} ${person.lastName}`)))];
  },
  contact: () => [h('h2', {}, 'Contact'), h('p', {}, 'Write to nobody@example.com.')],
};
let latest = 0;
async function show() {
  const turn = ++latest;
  const name = new URLSearchParams(location.search).get('view') ?? 'home';
  for (const link of $$('[data-view]')) if (link.dataset.view === name) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  document.title = `${Object.hasOwn(VIEWS, name) ? name[0].toUpperCase() + name.slice(1) : 'Not found'} | Single-page navigation`;
  const content = Object.hasOwn(VIEWS, name) ? await VIEWS[name]() : [h('h2', {}, 'Not found'), h('p', {}, 'There is no such view.')];
  if (turn === latest) byId('view').replaceChildren(...content);
}
for (const link of $$('[data-view]')) link.addEventListener('click', (event) => { event.preventDefault(); history.pushState(null, '', link.href); show(); });
window.addEventListener('popstate', show);
show();
