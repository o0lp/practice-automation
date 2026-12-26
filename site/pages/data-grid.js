import { $, $$, api, byId, h, money, on, say } from '/assets/site.js';

const state = { page: 1, sort: 'id', order: 'asc' };
let latest = 0;
let deleting;

async function load() {
  const request = ++latest;
  byId('grid').setAttribute('aria-busy', 'true');
  const query = new URLSearchParams({ ...state, limit: byId('grid-size').value });
  if (byId('grid-search').value) query.set('q', byId('grid-search').value);
  if (byId('grid-department').value) query.set('department', byId('grid-department').value);
  const { data } = await api(`/employees?${query}`);
  if (request !== latest) return; // A newer search has started.
  if (state.page > data.pages) { state.page = data.pages; await load(); return; }
  byId('grid-body').replaceChildren(...data.items.map(row));
  say('grid-status', data.total ? `${data.total} ${data.total === 1 ? 'employee' : 'employees'}` : 'No employees match.');
  say('page-label', `Page ${data.page} of ${data.pages}`);
  byId('previous').disabled = data.page === 1;
  byId('next').disabled = data.page === data.pages;
  for (const heading of $$('th[data-sort]')) heading.setAttribute('aria-sort', heading.dataset.sort !== state.sort ? 'none' : state.order === 'asc' ? 'ascending' : 'descending');
  countSelected();
  byId('grid').setAttribute('aria-busy', 'false');
}

function row(person) {
  const name = `${person.firstName} ${person.lastName}`;
  const role = h('td', { 'data-testid': 'cell-role' }, person.role);
  const edit = h('button', { type: 'button', class: 'quiet', 'data-testid': 'edit-row', 'aria-label': `Edit ${name}`, onclick: () => {
    const input = h('input', { value: role.textContent, 'aria-label': `Role of ${name}`, 'data-testid': 'edit-role' });
    const save = h('button', { type: 'button', class: 'quiet', 'data-testid': 'save-row', onclick: async () => {
      const { ok, data } = await api(`/employees/${person.id}`, { method: 'PATCH', body: { role: input.value } });
      if (!ok) { say('grid-status', data.errors?.[0].message ?? data.detail); return; }
      say('grid-status', `Saved ${name}.`);
      role.replaceChildren(data.role);
      save.replaceWith(edit);
    } }, 'Save');
    role.replaceChildren(input);
    edit.replaceWith(save);
    input.focus();
  } }, 'Edit');
  return h('tr', { 'data-id': person.id, 'data-testid': 'grid-row' },
    h('td', { 'data-testid': 'cell-select' }, h('input', { type: 'checkbox', 'data-testid': 'select-row', 'aria-label': `Select ${name}`, onchange: countSelected })), h('td', { 'data-testid': 'cell-name' }, name), h('td', { 'data-testid': 'cell-department' }, person.department), role,
    h('td', { class: 'number', 'data-testid': 'cell-salary' }, money(person.salary)), h('td', { 'data-testid': 'cell-start-date' }, person.startDate),
    h('td', { 'data-testid': 'cell-actions' }, h('div', { class: 'row' }, edit, h('button', { type: 'button', class: 'quiet', 'data-testid': 'delete-row', 'aria-label': `Delete ${name}`, onclick: () => { deleting = person; say('delete-name', name); byId('delete-dialog').showModal(); } }, 'Delete'))));
}

const boxes = () => $$('tbody input[type=checkbox]', byId('grid'));
function countSelected() {
  const count = boxes().filter((box) => box.checked).length;
  say('selected-count', `${count} selected`);
  byId('select-all').checked = count > 0 && count === boxes().length;
}
on('select-all', 'change', ({ target }) => { for (const box of boxes()) box.checked = target.checked; countSelected(); });

let typing;
on('grid-search', 'input', () => { clearTimeout(typing); typing = setTimeout(() => { state.page = 1; load(); }, 300); });
for (const id of ['grid-department', 'grid-size']) on(id, 'change', () => { state.page = 1; load(); });
for (const heading of $$('th[data-sort]')) $('button', heading).addEventListener('click', () => {
  const { sort } = heading.dataset;
  state.order = state.sort === sort && state.order === 'asc' ? 'desc' : 'asc';
  state.sort = sort;
  load();
});
on('previous', 'click', () => { state.page--; load(); });
on('next', 'click', () => { state.page++; load(); });
on('cancel-delete', 'click', () => byId('delete-dialog').close());
on('confirm-delete', 'click', async () => { await api(`/employees/${deleting.id}`, { method: 'DELETE' }); byId('delete-dialog').close(); await load(); });
await load();
