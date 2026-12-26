import { $, $$, say } from '/assets/site.js';

const random = () => Math.random().toString(36).slice(2, 10);
$('[data-random-id]').id = `button-${random()}`;
for (const button of $$('#shuffled button')) button.className = [...button.classList, `x-${random()}`].sort(() => Math.random() - 0.5).join(' ');

// The answers live in this script and not in the page, so a locator can't cheat.
const answers = new Map($$('[data-solves]').map((element) => { const { solves } = element.dataset; delete element.dataset.solves; return [element, solves]; }));
delete $('[data-random-id]').dataset.randomId;
const solved = new Set();
$('#challenges').addEventListener('click', ({ target }) => {
  const button = target.closest('button');
  if (!button) return;
  const card = button.closest('.card');
  const right = answers.has(button);
  if (right) solved.add(answers.get(button)); else solved.delete(String($$('.card').indexOf(card) + 1));
  card.classList.toggle('solved', right);
  say('score', `${solved.size} of ${answers.size} solved`);
});
