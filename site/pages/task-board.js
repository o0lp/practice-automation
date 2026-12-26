import { $, $$, api, byId, h, say } from '/assets/site.js';

const STATUSES = ['todo', 'doing', 'done'];
const NAMES = { todo: 'To do', doing: 'Doing', done: 'Done' };
const { items } = (await api('/todos?limit=100')).data;

async function move(todo, status) {
  if (todo.status === status) return;
  const { ok, data } = await api(`/todos/${todo.id}`, { method: 'PATCH', body: { status } });
  if (ok) Object.assign(todo, data);
  say('board-status', ok ? `Moved “${todo.title}” to ${NAMES[status]}.` : 'The move did not work.');
  draw();
}
function card(todo) {
  const index = STATUSES.indexOf(todo.status);
  const button = (to, text) => h('button', { type: 'button', class: 'quiet', 'data-testid': to < index ? 'move-left' : 'move-right', disabled: !STATUSES[to], 'aria-label': STATUSES[to] ? `Move ${todo.title} to ${NAMES[STATUSES[to]]}` : `${todo.title} can’t move further`, onclick: () => move(todo, STATUSES[to]) }, text);
  return h('li', { class: 'tile', draggable: 'true', 'data-testid': 'task', 'data-id': todo.id, ondragstart: ({ dataTransfer }) => dataTransfer.setData('text/plain', String(todo.id)) }, todo.title, h('div', { class: 'row' }, button(index - 1, '←'), button(index + 1, '→')));
}
function draw() {
  for (const status of STATUSES) {
    const mine = items.filter((todo) => todo.status === status);
    $('ul', byId(`column-${status}`)).replaceChildren(...mine.map(card));
    say(`count-${status}`, mine.length);
  }
}
for (const column of $$('.column')) {
  column.addEventListener('dragover', (event) => { event.preventDefault(); column.classList.add('over'); });
  column.addEventListener('dragleave', () => column.classList.remove('over'));
  column.addEventListener('drop', (event) => {
    event.preventDefault();
    column.classList.remove('over');
    const todo = items.find(({ id }) => String(id) === event.dataTransfer.getData('text/plain'));
    if (todo) move(todo, column.dataset.status);
  });
}
draw();
