import { $, $$ } from '/assets/site.js';

const page = $('#playground-page');
const rows = $$('[data-testid="order"]', page);
const TASKS = [
  ['Exercise 1: match all three order rows, and nothing else.', rows],
  ['Exercise 2: match the whole table, by test id.', [page]],
  ['Exercise 3: match the status of every order.', $$('[data-testid="order-status"]', page)],
  ['Exercise 4: match only Ben’s row. The order of the rows can change. CSS can’t find text, but XPath can.', [rows[1]]],
  ['Exercise 5: match the Open button in Chen’s row, without a position.', [$('button', rows[2])]],
];
const input = $('#playground-input');
const kind = $('#playground-kind');
const result = $('#playground-result');
let task = 0;

function find(text) {
  if (kind.value === 'testid') return $$(`[data-testid="${CSS.escape(text)}"]`);
  if (kind.value === 'css') return $$(text);
  const found = document.evaluate(text, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
  return Array.from({ length: found.snapshotLength }, (_, index) => found.snapshotItem(index)).filter((node) => node instanceof Element);
}
const usesPosition = (text) => /nth-|:first|:last|\[\d+\]|position\(|last\(|\.r-/.test(text);

function check() {
  for (const old of $$('.found')) old.classList.remove('found');
  result.classList.remove('bad');
  const text = input.value.trim();
  if (!text) { result.textContent = 'Matches show up below while you type.'; return; }
  let found;
  try { found = find(text); } catch { result.textContent = `That isn’t valid ${kind.value === 'css' ? 'CSS' : 'XPath'} yet.`; result.classList.add('bad'); return; }
  for (const element of found) if (page.contains(element)) element.classList.add('found');
  const wanted = TASKS[task][1];
  const right = found.length === wanted.length && wanted.every((element) => found.includes(element));
  const outside = found.some((element) => !page.contains(element));
  result.textContent = right && usesPosition(text) ? 'It finds the right thing today. Now try it without a position or a generated class.'
    : right ? 'Solved. Go on to the next exercise.'
      : `${found.length} ${found.length === 1 ? 'match' : 'matches'}${outside ? ', some of them outside the table' : ''}. You need ${wanted.length}.`;
}
function show() { $('#playground-task').textContent = TASKS[task][0]; check(); }
input.addEventListener('input', check);
kind.addEventListener('change', check);
$('#playground-skip').addEventListener('click', () => { task = (task + 1) % TASKS.length; input.value = ''; show(); input.focus(); });
show();
