import { $, $$, api, byId, h, on, say } from '/assets/site.js';

let items = [];
const loading = api('/todos?limit=100');
let filter = 'all';
const patch = async (todo, body) => { const { ok, data } = await api(`/todos/${todo.id}`, { method: 'PATCH', body }); if (ok) Object.assign(todo, data); draw(); };
const remove = async (todo) => { await api(`/todos/${todo.id}`, { method: 'DELETE' }); items = items.filter((other) => other !== todo); draw(); };

function row(todo) {
  const done = todo.status === 'done';
  const title = h('span', { class: `title ${done ? 'finished' : ''}`, 'data-testid': 'todo-title', ondblclick: () => {
    const input = h('input', { class: 'title', value: todo.title, maxlength: 200, 'aria-label': `Rename ${todo.title}`, 'data-testid': 'rename' });
    let closed = false;
    const finish = (save) => { if (closed) return; closed = true; if (save && input.value.trim()) patch(todo, { title: input.value }); else draw(); };
    input.addEventListener('keydown', ({ key }) => { if (key === 'Enter') finish(true); if (key === 'Escape') finish(false); });
    input.addEventListener('blur', () => finish(true));
    title.replaceWith(input);
    input.focus();
  } }, todo.title);
  return h('li', { 'data-testid': 'todo', 'data-id': todo.id }, h('input', { type: 'checkbox', 'data-testid': 'todo-done', checked: done, 'aria-label': `Finish ${todo.title}`, onchange: () => patch(todo, { status: done ? 'todo' : 'done' }) }), title,
    h('span', { class: 'tag', 'data-testid': 'todo-priority' }, todo.priority), h('button', { type: 'button', class: 'quiet', 'data-testid': 'delete-todo', 'aria-label': `Delete ${todo.title}`, onclick: () => remove(todo) }, 'Delete'));
}
function draw() {
  const shown = items.filter((todo) => filter === 'all' || (todo.status === 'done') === (filter === 'done'));
  byId('todos').replaceChildren(...shown.map(row));
  byId('nothing').hidden = shown.length > 0;
  const left = items.filter((todo) => todo.status !== 'done').length;
  say('left', `${left} ${left === 1 ? 'item' : 'items'} left`);
}
$('#new-todo').addEventListener('submit', async (event) => {
  event.preventDefault();
  // An item added before the list arrives would be lost when it does.
  await loading;
  const { ok, data } = await api('/todos', { method: 'POST', body: { title: byId('new-title').value, priority: byId('new-priority').value } });
  if (!ok) return;
  items.push(data);
  byId('new-title').value = '';
  draw();
});
for (const button of $$('[data-filter]')) button.addEventListener('click', () => {
  ({ filter } = button.dataset);
  for (const other of $$('[data-filter]')) other.setAttribute('aria-pressed', String(other === button));
  draw();
});
on('clear-done', 'click', async () => { for (const todo of items.filter(({ status }) => status === 'done')) await remove(todo); });
({ items } = (await loading).data);
draw();
