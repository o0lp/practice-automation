import { $, $$, byId, h, say } from '/assets/site.js';

const FILES = { Documents: { Work: ['report.pdf', 'budget.xlsx'], Home: ['recipes.txt'] }, Pictures: ['beach.jpg', 'mountain.jpg'], Music: ['song.mp3'] };
const tree = byId('tree');

function build(name, children) {
  const isFolder = children !== undefined;
  const label = h('span', { class: 'line' }, h('span', { class: 'twist', 'aria-hidden': 'true' }, isFolder ? '▸' : ''), h('input', { type: 'checkbox', tabindex: '-1', 'aria-label': name, 'data-testid': `select-${name}` }), name);
  const item = h('li', { role: 'treeitem', tabindex: '-1', 'aria-label': name, 'aria-selected': 'false', 'aria-expanded': isFolder ? 'false' : null, 'data-testid': `node-${name}` }, label);
  if (isFolder) item.append(h('ul', { role: 'group', 'data-testid': `children-${name}` }, ...(Array.isArray(children) ? children.map((child) => build(child)) : Object.entries(children).map(([key, value]) => build(key, value)))));
  return item;
}
tree.append(...Object.entries(FILES).map(([name, children]) => build(name, children)));

const box = (item) => $('input', item);
const isFolder = (item) => item.hasAttribute('aria-expanded');
function expand(item, open) {
  if (!isFolder(item)) return;
  item.setAttribute('aria-expanded', String(open));
  $('.twist', item).textContent = open ? '▾' : '▸';
}
function check(item, value) {
  for (const input of $$('input', item)) { input.checked = value; input.indeterminate = false; }
  for (let parent = item.parentElement.closest('[role=treeitem]'); parent; parent = parent.parentElement.closest('[role=treeitem]')) {
    const inside = $$('ul input', parent);
    const count = inside.filter((input) => input.checked).length;
    box(parent).checked = count === inside.length;
    box(parent).indeterminate = count > 0 && count < inside.length;
  }
  for (const node of $$('[role=treeitem]')) node.setAttribute('aria-selected', String(box(node).checked));
  const files = $$('[role=treeitem]:not([aria-expanded])').filter((node) => box(node).checked).map((node) => node.getAttribute('aria-label'));
  say('tree-result', files.join(', ') || 'Nothing selected');
}
tree.addEventListener('click', ({ target }) => {
  const item = target.closest('[role=treeitem]');
  if (!item) return;
  if (target.matches('input')) check(item, target.checked);
  else expand(item, item.getAttribute('aria-expanded') !== 'true');
});
const visible = () => $$('[role=treeitem]').filter((item) => item.offsetParent !== null);
function focus(item) {
  if (!item) return;
  for (const node of $$('[role=treeitem]')) node.tabIndex = -1;
  item.tabIndex = 0;
  item.focus();
}
tree.addEventListener('keydown', (event) => {
  const item = event.target.closest('[role=treeitem]');
  const items = visible();
  const index = items.indexOf(item);
  const open = item.getAttribute('aria-expanded') === 'true';
  const actions = {
    ArrowDown: () => focus(items[index + 1]), ArrowUp: () => focus(items[index - 1]), Home: () => focus(items[0]), End: () => focus(items.at(-1)),
    ArrowRight: () => (isFolder(item) && !open ? expand(item, true) : focus($('[role=treeitem]', item))),
    ArrowLeft: () => (open ? expand(item, false) : focus(item.parentElement.closest('[role=treeitem]'))),
    Enter: () => expand(item, !open), ' ': () => check(item, !box(item).checked),
  };
  if (!actions[event.key]) return;
  event.preventDefault();
  actions[event.key]();
});
tree.firstElementChild.tabIndex = 0;
