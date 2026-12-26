// The inspector: point at an element to see its test id, role and name, with locators to copy.
import { $, $$, byId, h, saved } from '/assets/site.js';

const TOOLS = {
  'playwright-csharp': 'C# with Playwright', 'selenium-csharp': 'C# with Selenium', 'playwright-java': 'Java with Playwright', 'selenium-java': 'Java with Selenium',
  'playwright-python': 'Python with Playwright', 'selenium-python': 'Python with Selenium', 'playwright-typescript': 'TypeScript with Playwright', 'cypress-javascript': 'JavaScript with Cypress',
};
const ROLES = { A: 'link', BUTTON: 'button', SELECT: 'combobox', TEXTAREA: 'textbox', H1: 'heading', H2: 'heading', H3: 'heading', TABLE: 'table', TR: 'row', TD: 'cell', UL: 'list', OL: 'list', LI: 'listitem', IMG: 'img', DIALOG: 'dialog', PROGRESS: 'progressbar', METER: 'meter', OUTPUT: 'status', NAV: 'navigation', MAIN: 'main', ASIDE: 'complementary' };
const INPUTS = { checkbox: 'checkbox', radio: 'radio', range: 'slider', number: 'spinbutton', search: 'searchbox', button: 'button', submit: 'button', text: 'textbox', email: 'textbox', tel: 'textbox', url: 'textbox' };
const NAMED_BY_TEXT = ['link', 'button', 'heading', 'cell', 'tab', 'menuitem', 'option', 'treeitem'];

const clean = (text) => (text ?? '').replace(/\s+/g, ' ').trim();
const roleOf = (element) => element.getAttribute('role') ?? (element.tagName === 'INPUT' ? INPUTS[element.type] : element.tagName === 'A' && !element.hasAttribute('href') ? undefined : ROLES[element.tagName]);

function nameOf(element, role) {
  const labelled = element.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => element.getRootNode().getElementById(id)?.textContent).join(' ');
  const label = [...(element.labels ?? [])].map((each) => [...each.childNodes].filter((node) => !node.contains(element)).map((node) => node.textContent).join('')).join(' ');
  return clean(labelled || element.getAttribute('aria-label') || label || element.getAttribute('alt') || (NAMED_BY_TEXT.includes(role) ? element.textContent : ''));
}

const sameId = (element, scope = element.getRootNode()) => $$(`[data-testid="${CSS.escape(element.dataset.testid)}"]`, scope);

/** The shortest piece of text that only this element has among the others with its test id. */
function ownText(element, others) {
  const pieces = [element, ...element.querySelectorAll('*')].filter((each) => !each.childElementCount).map((each) => clean(each.textContent)).filter((text) => text && text.length < 60);
  return pieces.find((text) => others.every((other) => other === element || !clean(other.textContent).toLowerCase().includes(text.toLowerCase())));
}

/** Steps that lead to exactly one element: [{ id, text }], outermost first. Undefined if test ids alone can't. */
function pathTo(element) {
  const matches = sameId(element);
  if (matches.length === 1) return [{ id: element.dataset.testid }];
  const text = ownText(element, matches);
  if (text) return [{ id: element.dataset.testid, text }];
  for (let parent = element.parentElement?.closest('[data-testid]'); parent; parent = parent.parentElement?.closest('[data-testid]')) {
    if (sameId(element, parent).length !== 1) return undefined;
    const steps = pathTo(parent);
    if (steps) return [...steps, { id: element.dataset.testid }];
  }
}

const double = (text) => JSON.stringify(text);
const single = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
/** XPath has no escapes, so text with both kinds of quotes has to be joined. */
const xpathText = (text) => (!text.includes("'") ? `'${text}'` : !text.includes('"') ? `"${text}"` : `concat(${text.split("'").map((part) => `'${part}'`).join(`, "'", `)})`);
const roleName = (role) => role[0].toUpperCase() + role.slice(1);

/** Whether the element can be found by the text a person reads on it. */
const byText = (role, name, element) => NAMED_BY_TEXT.includes(role) && clean(element.textContent) === name;

/** Selenium writes the same selectors in every language. Only text needs XPath. */
const selenium = (css, xpath) => ({
  path: (steps) => (steps.some(({ text }) => text)
    ? xpath(steps.map(({ id, text }) => `//*[@data-testid='${id}']${text ? `[contains(normalize-space(), ${xpathText(text)})]` : ''}`).join(''))
    : css(steps.map(({ id }) => `[data-testid='${id}']`).join(' '))),
  role: (role, name, element) => (byText(role, name, element) ? xpath(`//${element.localName}[normalize-space()=${xpathText(name)}]`) : undefined),
});

const WRITE = {
  'playwright-csharp': {
    path: (steps) => `Page${steps.map(({ id, text }) => `.GetByTestId(${double(id)})${text ? `.Filter(new() { HasText = ${double(text)} })` : ''}`).join('')}`,
    role: (role, name) => `Page.GetByRole(AriaRole.${roleName(role)}, new() { Name = ${double(name)}, Exact = true })`,
  },
  'playwright-typescript': {
    path: (steps) => `page${steps.map(({ id, text }) => `.getByTestId(${single(id)})${text ? `.filter({ hasText: ${single(text)} })` : ''}`).join('')}`,
    role: (role, name) => `page.getByRole(${single(role)}, { name: ${single(name)}, exact: true })`,
  },
  'playwright-java': {
    path: (steps) => `page${steps.map(({ id, text }) => `.getByTestId(${double(id)})${text ? `.filter(new Locator.FilterOptions().setHasText(${double(text)}))` : ''}`).join('')}`,
    role: (role, name) => `page.getByRole(AriaRole.${role.toUpperCase()}, new Page.GetByRoleOptions().setName(${double(name)}).setExact(true))`,
  },
  'playwright-python': {
    path: (steps) => `page${steps.map(({ id, text }) => `.get_by_test_id(${double(id)})${text ? `.filter(has_text=${double(text)})` : ''}`).join('')}`,
    role: (role, name) => `page.get_by_role(${double(role)}, name=${double(name)}, exact=True)`,
  },
  'selenium-csharp': selenium((css) => `By.CssSelector(${double(css)})`, (xpath) => `By.XPath(${double(xpath)})`),
  'selenium-java': selenium((css) => `By.cssSelector(${double(css)})`, (xpath) => `By.xpath(${double(xpath)})`),
  'selenium-python': selenium((css) => `(By.CSS_SELECTOR, ${double(css)})`, (xpath) => `(By.XPATH, ${double(xpath)})`),
  'cypress-javascript': {
    path: (steps) => `cy${steps.map(({ id, text }, index) => (text ? `.contains(${single(`[data-testid="${id}"]`)}, ${single(text)})` : `.${index ? 'find' : 'get'}(${single(`[data-testid="${id}"]`)})`)).join('')}`,
    role: (role, name, element) => (byText(role, name, element) ? `cy.contains(${single(element.localName)}, ${single(name)})` : undefined),
  },
};

/** Everything the panel shows about an element. */
export function describe(element, tool) {
  const id = element.dataset.testid;
  const role = roleOf(element);
  const name = nameOf(element, role);
  const matches = id ? sameId(element).length : 0;
  const steps = id && pathTo(element);
  const locators = [];
  if (steps) locators.push(['By test id', WRITE[tool].path(steps)]);
  const byRole = role && name && name.length < 80 && WRITE[tool].role(role, name, element);
  if (byRole) locators.push([tool.startsWith('playwright') ? 'By role and name' : 'By text', byRole]);
  const advice = !id ? 'It has no test id. Use its role and name, or its label.'
    : matches === 1 ? 'Its test id matches only this element.'
      : steps ? `Its test id matches ${matches} elements, so the locator narrows them down first.`
        : `Its test id matches ${matches} elements, and nothing in the page tells this one apart. Count them, or pick one by position.`;
  return { id, role, name, matches, advice, locators, tag: element.localName };
}

const toggle = $('#inspect-toggle');
let panel, outline, current;

function draw() {
  if (!current) return;
  const about = describe(current, byId('inspect-tool', panel).value);
  const fact = (label, id, value) => [h('dt', { 'data-testid': `${id}-label` }, label), h('dd', { 'data-testid': id }, value || 'none')];
  byId('inspect-facts', panel).replaceChildren(...fact('Element', 'inspect-tag', `<${about.tag}>`), ...fact('Test id', 'inspect-id', about.id), ...fact('Role', 'inspect-role', about.role), ...fact('Name', 'inspect-name', about.name.slice(0, 80)));
  byId('inspect-advice', panel).textContent = about.advice;
  byId('inspect-locators', panel).replaceChildren(...about.locators.map(([label, code]) => {
    const button = h('button', { type: 'button', class: 'quiet', 'data-testid': 'inspect-copy', 'aria-label': `Copy the locator ${label.toLowerCase()}`, onclick: async () => {
      try { await navigator.clipboard.writeText(code); button.textContent = 'Copied'; } catch { button.textContent = 'Blocked'; }
    } }, 'Copy');
    return h('div', { class: 'inspect-locator', 'data-testid': 'inspect-locator' }, h('span', { 'data-testid': 'inspect-locator-label' }, label), h('code', { 'data-testid': 'inspect-locator-code' }, code), button);
  }));
  const box = current.getBoundingClientRect();
  Object.assign(outline.style, { left: `${box.left - 3}px`, top: `${box.top - 3}px`, width: `${box.width + 6}px`, height: `${box.height + 6}px` });
  outline.hidden = false;
}

function target(event) {
  const element = event.composedPath()[0];
  if (!(element instanceof Element) || panel.contains(element) || toggle.contains(element)) return undefined;
  return element.closest('[data-testid]') ?? element;
}
function point(event) {
  const element = target(event);
  if (!element || element === current || panel.dataset.held === 'true') return;
  current = element;
  draw();
}
function pick(event) {
  const element = target(event);
  if (!element) return;
  // While inspecting, a click chooses the element. It never presses it.
  event.preventDefault();
  event.stopImmediatePropagation();
  if (event.type !== 'click') return;
  const again = panel.dataset.held === 'true' && element === current;
  panel.dataset.held = String(!again);
  current = element;
  draw();
}
const escape = (event) => { if (event.key === 'Escape') { event.preventDefault(); stop(); toggle.focus(); } };
const LISTENERS = [['pointerover', point], ['focusin', point], ['pointerdown', pick], ['mousedown', pick], ['click', pick], ['keydown', escape], ['scroll', draw]];

function start() {
  panel = h('section', { class: 'inspector', 'data-testid': 'inspector', 'aria-label': 'Element inspector', popover: 'manual' },
    h('div', { class: 'row', 'data-testid': 'inspect-bar' },
      h('label', { for: 'inspect-tool', 'data-testid': 'inspect-tool-label' }, 'Locators for'),
      h('select', { id: 'inspect-tool', 'data-testid': 'inspect-tool', onchange: ({ target: { value } }) => { saved.set('code:language', value); draw(); } },
        ...Object.entries(TOOLS).map(([value, label]) => h('option', { value, 'data-testid': 'inspect-tool-option' }, label))),
      h('button', { type: 'button', class: 'quiet', 'data-testid': 'inspect-close', onclick: () => { stop(); toggle.focus(); } }, 'Close')),
    h('p', { 'data-testid': 'inspect-advice', role: 'status' }, 'Point at an element, or move to it with Tab. Click it to keep it here, and click it again to let go.'),
    h('dl', { 'data-testid': 'inspect-facts' }),
    h('div', { class: 'stack', 'data-testid': 'inspect-locators' }));
  outline = h('div', { class: 'inspect-outline', hidden: true, 'aria-hidden': 'true', 'data-testid': 'inspect-outline' });
  document.body.append(outline, panel);
  const language = saved.get('code:language');
  byId('inspect-tool', panel).value = language in TOOLS ? language : 'playwright-csharp';
  panel.showPopover();
  for (const [type, listener] of LISTENERS) window.addEventListener(type, listener, true);
  toggle.setAttribute('aria-pressed', 'true');
}
function stop() {
  for (const [type, listener] of LISTENERS) window.removeEventListener(type, listener, true);
  panel.remove();
  outline.remove();
  current = undefined;
  toggle.setAttribute('aria-pressed', 'false');
}
toggle?.addEventListener('click', () => (toggle.getAttribute('aria-pressed') === 'true' ? stop() : start()));
