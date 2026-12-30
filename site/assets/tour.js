// A short tour of a page, offered once on the first visit. The rules are in docs/tour.md.
// It is a file without anything of a single site in it, so that sites and apps in other repositories can have the same copy, with tour.css.
const make = (tag, set = {}, ...children) => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(set)) if (value !== undefined) element.setAttribute(name, value);
  element.append(...children);
  return element;
};

/**
 * Offers the tour, and starts it from everything with `data-tour`. Returns { offer, start, close }. `close` takes the question away.
 *
 * title, line   What the question says. `{steps}` becomes the number of steps.
 * steps         [{ at, title, text }]: a CSS selector and what to say about it. A step whose part isn't on the page is left out.
 * again         A sentence for the last step: where to start the tour again.
 * look          Colors and shape: paper, ink, line, accent, on, radius, font. They can be custom properties of the page.
 * after         A CSS selector. The question then stands in the page below that part, and covers nothing.
 * icon          A picture. The question then fills the screen, for the first start of an app.
 * asked, save   Whether the person was asked before, and how to remember it. By default in localStorage.
 * allowed       Says whether now is a good moment. When it isn't, the question waits for the next visit.
 * robots        Whether automated browsers get the question too. Other people's tests must never find it in their way.
 * changed       Called after the tour, or after the question was answered.
 */
export function tour({ title, line, steps, again = '', look = {}, after, icon, asked, save, allowed = () => true, robots = false, changed = () => {} }) {
  const KEY = 'o0lp-tour';
  asked ??= () => localStorage.getItem(KEY) !== null;
  save ??= () => localStorage.setItem(KEY, 'asked');
  let question, dialog, spot, at = 0, parts = [];

  const seen = (selector) => [...document.querySelectorAll(selector)].find((element) => element.getClientRects().length);
  const paint = (element) => { for (const [name, value] of Object.entries(look)) element.style.setProperty(`--tour-${name}`, value); return element; };
  const button = (id, label, act, main) => {
    const element = make('button', { type: 'button', 'data-testid': `tour-${id}`, ...(main && { class: 'tour-main' }) }, label);
    element.addEventListener('click', act);
    return element;
  };

  function close() {
    question?.remove();
    question = undefined;
    removeEventListener('focusin', typing);
  }
  // Whoever starts to fill in a form has found their way.
  function typing({ target }) { if (target.matches?.('input, select, textarea') && !question?.contains(target)) close(); }

  /** Asks, if this is the first visit and nothing else is in the way. */
  function offer() {
    if (question || dialog || (navigator.webdriver && !robots) || !allowed()) return false;
    // Without a place to remember the answer, it would ask on every visit.
    const place = after && seen(after);
    if (after && !place) return false;
    try { if (asked()) return false; save(); } catch { return false; }
    const count = steps.filter((step) => seen(step.at)).length;
    const words = [make('h2', { id: 'tour-question', 'data-testid': 'tour-question-title' }, title), make('p', { 'data-testid': 'tour-question-text' }, line.replace('{steps}', count))];
    const answers = make('div', { class: 'tour-buttons', 'data-testid': 'tour-question-buttons' }, button('yes', 'Show me around', () => { close(); start(); }, true), button('no', 'No, thanks', () => { close(); changed(); }));
    if (icon) {
      question = paint(make('dialog', { class: 'tour tour-screen', 'aria-labelledby': 'tour-question', 'data-testid': 'tour-question' }, make('div', { 'data-testid': 'tour-question-inside' }, make('img', { src: icon, alt: '', 'data-testid': 'tour-icon' }), ...words, answers)));
      question.addEventListener('close', () => { if (question) { close(); changed(); } });
      document.body.append(question);
      question.showModal();
      return true;
    }
    question = paint(make('section', { class: `tour ${place ? 'tour-inside' : 'tour-card'}`, 'aria-labelledby': 'tour-question', 'data-testid': 'tour-question' }, ...words, answers));
    if (place) place.after(question);
    else {
      // Early in the page, so that it is close with the keyboard too.
      const skip = document.querySelector('body > .skip');
      if (skip) skip.after(question); else document.body.prepend(question);
      addEventListener('focusin', typing);
    }
    return true;
  }

  /** Puts the light on the part and the text beside it. The text never leaves the screen. */
  function place() {
    if (!dialog || !parts[at]) return;
    const target = seen(parts[at].at);
    if (!target) return;
    const { left, right, top, bottom } = target.getBoundingClientRect(), EDGE = 8, GAP = 14, wide = innerWidth, high = innerHeight;
    const width = dialog.offsetWidth, height = dialog.offsetHeight, small = wide < 640;
    const box = { left: Math.max(4, left - 6), right: Math.min(wide - 4, right + 6), top: Math.max(4, top - 6), bottom: Math.min(high - 4, bottom + 6) };
    let x = small ? (wide - width) / 2 : Math.min(wide - width - EDGE, Math.max(EDGE, box.left)), y;
    if (box.bottom + GAP + height <= high - EDGE) y = box.bottom + GAP;
    else if (box.top - GAP - height >= EDGE) y = box.top - GAP - height;
    else if (!small && box.right + GAP + width <= wide - EDGE) [x, y] = [box.right + GAP, Math.min(high - height - EDGE, Math.max(EDGE, box.top))];
    else if (!small && box.left - GAP - width >= EDGE) [x, y] = [box.left - GAP - width, Math.min(high - height - EDGE, Math.max(EDGE, box.top))];
    else {
      y = high - height - EDGE;
      if (small) box.bottom = Math.max(box.top + 40, Math.min(box.bottom, y - GAP)); else x = wide - width - EDGE;
    }
    Object.assign(dialog.style, { left: `${x}px`, top: `${y}px` });
    Object.assign(spot.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${Math.max(0, box.right - box.left)}px`, height: `${Math.max(0, box.bottom - box.top)}px` });
  }

  function show(index) {
    at = index;
    const step = parts[at], last = at === parts.length - 1, target = seen(step.at);
    const heading = make('h2', { id: 'tour-title', tabindex: '-1', 'data-testid': 'tour-title' }, step.title);
    const end = button('close', '', () => dialog.close());
    end.setAttribute('aria-label', 'Close the tour');
    dialog.replaceChildren(heading, make('p', { 'data-testid': 'tour-text' }, step.text, ...(last && again ? [` ${again}`] : [])),
      make('div', { class: 'tour-buttons', 'data-testid': 'tour-buttons' }, make('span', { 'data-testid': 'tour-count' }, `${at + 1} of ${parts.length}`),
        ...(at ? [button('back', 'Back', () => show(at - 1))] : []),
        last ? button('done', 'Done', () => dialog.close(), true) : button('next', 'Next', () => show(at + 1), true)), end);
    if (target) {
      const { top, bottom } = target.getBoundingClientRect();
      // Not smooth: the light would stand on the wrong part until the page arrived.
      if (top < 0 || bottom > innerHeight - dialog.offsetHeight - 30) scrollTo({ top: Math.max(0, scrollY + top - 80), behavior: 'instant' });
    }
    place();
    heading.focus({ preventScroll: true });
  }

  function start() {
    close();
    parts = steps.filter((step) => seen(step.at));
    if (dialog || !parts.length) return;
    try { save(); } catch { /* Then it can ask again on the next visit. */ }
    const from = { x: scrollX, y: scrollY };
    spot = paint(make('div', { class: 'tour-spot', 'aria-hidden': 'true', 'data-testid': 'tour-spot' }));
    dialog = paint(make('dialog', { class: 'tour tour-step', 'aria-labelledby': 'tour-title', 'data-testid': 'tour' }));
    dialog.addEventListener('close', () => {
      removeEventListener('scroll', place, true);
      removeEventListener('resize', place);
      dialog.remove(); spot.remove();
      dialog = undefined;
      scrollTo({ left: from.x, top: from.y, behavior: 'instant' });
      changed();
    });
    document.body.append(spot, dialog);
    // The rest of the page can't be used while it is open, and Escape closes it. The browser does both.
    dialog.showModal();
    addEventListener('scroll', place, true);
    addEventListener('resize', place);
    show(0);
  }

  document.addEventListener('click', (event) => { if (event.target.closest?.('[data-tour]')) start(); });
  return { offer, start, close };
}

/** For a site: adds the styles, waits until `answered`, which says that no question about privacy is open, and then offers the tour. `#tour` in the address starts it. */
export async function siteTour({ answered = window.o0lpAnswered, ...config }) {
  const styles = make('link', { rel: 'stylesheet', href: new URL('tour.css', import.meta.url).href });
  await new Promise((done) => { styles.addEventListener('load', done); styles.addEventListener('error', done); document.head.append(styles); });
  const { offer, start } = tour({ again: 'You can start this tour again at the bottom of the page.', ...config });
  const asked = () => { if (location.hash === '#tour') start(); };
  addEventListener('hashchange', asked);
  if (location.hash === '#tour') asked();
  else answered?.then(() => setTimeout(offer, 600));
}
