import { $, $$, byId, h, money, on, say } from '/assets/site.js';

let made = 0;
const rows = $('#rows');

function refresh() {
  say('total', money($$('[name=amount]', rows).reduce((sum, input) => sum + (Number(input.value) || 0), 0)));
  const all = $$('.expense', rows);
  for (const row of all) $('button', row).disabled = all.length === 1;
}
function addRow() {
  const id = ++made;
  const row = h('div', { class: 'row expense', 'data-testid': 'expense' },
    h('label', { for: `item-${id}`, 'data-testid': 'item-label' }, 'Item'), h('input', { id: `item-${id}`, name: 'item', required: true, 'data-testid': 'item' }),
    h('label', { for: `amount-${id}`, 'data-testid': 'amount-label' }, 'Amount'), h('input', { id: `amount-${id}`, name: 'amount', type: 'number', min: '0.01', step: '0.01', required: true, 'data-testid': 'amount' }),
    h('button', { type: 'button', class: 'plain', 'data-testid': 'remove-row', onclick: () => { row.remove(); refresh(); } }, 'Remove'));
  rows.append(row);
  refresh();
  return row;
}
addRow();
on('add-row', 'click', () => $('input', addRow()).focus());
rows.addEventListener('input', refresh);
$('#claim').addEventListener('submit', (event) => {
  event.preventDefault();
  const claim = $$('.expense', rows).map((row) => ({ item: $('[name=item]', row).value, amount: Number($('[name=amount]', row).value) }));
  byId('sent').hidden = false;
  say('sent', JSON.stringify(claim, null, 2));
});
