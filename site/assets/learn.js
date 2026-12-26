import { $, $$, byId, saved } from '/assets/site.js';

// Every block of code on the page shows the same language, and the next page remembers it.
const choices = { language: saved.get('code:language', 'playwright-csharp'), system: saved.get('code:system', 'GitHub Actions') };
function showCode() {
  for (const block of $$('.code')) {
    const versions = $$('[data-language]', block);
    const fits = ({ dataset }) => dataset.language === choices.language && (!dataset.system || dataset.system === choices.system);
    const shown = versions.find(fits) ?? versions[0];
    for (const version of versions) version.hidden = version !== shown;
  }
  for (const select of $$('[data-choose]')) select.value = choices[select.dataset.choose];
}
showCode();
for (const select of $$('[data-choose]')) {
  select.addEventListener('change', () => {
    const { choose } = select.dataset;
    // Blocks above this one can change height, so keep the menu where it was.
    const { top } = select.getBoundingClientRect();
    choices[choose] = select.value;
    saved.set(`code:${choose}`, select.value);
    showCode();
    scrollBy(0, select.getBoundingClientRect().top - top);
  });
}

export async function copy(button, text) {
  const label = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; } catch { button.textContent = 'Copying was blocked'; }
  setTimeout(() => { button.textContent = label; }, 1500);
}
for (const button of $$('[data-copy]')) button.addEventListener('click', () => copy(button, $('[data-language]:not([hidden]) pre', button.closest('.code')).textContent));

for (const question of $$('.question')) {
  question.addEventListener('change', ({ target }) => {
    const right = target.value === question.dataset.answer;
    const result = byId('question-result', question);
    result.textContent = right ? `Right. ${result.dataset.why}` : 'Not quite. Try another answer.';
    result.classList.toggle('right', right);
  });
}

const done = new Set(saved.get('lessons-done', []));
const button = $('#lesson-done');
if (button) {
  const { lesson } = $('[data-lesson]').dataset;
  const label = () => { button.textContent = done.has(lesson) ? 'Done' : 'Mark as done'; button.setAttribute('aria-pressed', String(done.has(lesson))); };
  button.addEventListener('click', () => {
    if (!done.delete(lesson)) done.add(lesson);
    saved.set('lessons-done', [...done]);
    label();
  });
  label();
}

const links = $$('[data-lesson-link]');
if (links.length) {
  for (const item of links) byId('lesson-state', item).hidden = !done.has(item.dataset.lessonLink);
  const finished = links.filter((item) => done.has(item.dataset.lessonLink)).length;
  if (finished) byId('course-progress').textContent = finished === links.length ? 'You finished the course.' : `${finished} of ${links.length} lessons done.`;
}
