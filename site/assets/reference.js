import { $, $$ } from '/assets/site.js';
import { copy } from '/assets/learn.js';

for (const button of $$('[data-copy-diagram]')) button.addEventListener('click', () => copy(button, $('pre', button.closest('details')).textContent));

const [filter, topic, status] = [$('#term-filter'), $('#term-topic'), $('#term-status')];
if (filter) {
  const show = () => {
    const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const section of $$('[data-topic]')) {
      let here = 0;
      for (const term of $$('[data-term]', section)) {
        // Only the names and the meaning count. "See also" would bring in terms that are about something else.
        const text = ['term-name', 'term-also', 'term-what'].map((id) => $(`[data-testid="${id}"]`, term)?.textContent ?? '').join(' ').toLowerCase();
        term.hidden = (topic.value && topic.value !== section.dataset.topic) || !words.every((word) => text.includes(word));
        if (!term.hidden) here++;
      }
      section.hidden = !here;
      // A diagram explains the whole topic, so it would be in the way between a few results.
      for (const diagram of $$('.diagram', section)) diagram.hidden = words.length > 0;
      shown += here;
    }
    status.textContent = shown ? `${shown} ${shown === 1 ? 'term' : 'terms'}` : 'No terms match.';
  };
  filter.addEventListener('input', show);
  topic.addEventListener('change', show);

  // A link to a term must work while the filter hides that term.
  const follow = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.closest('[data-topic]') || !target.closest('[hidden]')) return;
    filter.value = topic.value = '';
    show();
    target.scrollIntoView();
  };
  addEventListener('hashchange', follow);
}
