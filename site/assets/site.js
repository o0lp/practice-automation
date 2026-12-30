/** Finds one element, by selector. */
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
/** Finds one element, by its data-testid. */
export const byId = (id, root = document) => root.querySelector(`[data-testid="${id}"]`);
export const on = (id, type, listener) => byId(id).addEventListener(type, listener);
export const say = (id, text) => { byId(id).textContent = text; };
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

/** Builds an element: h('button', { type: 'button', onclick }, 'Save'). Text is never read as HTML. */
export function h(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else if (value === true) element.setAttribute(name, '');
    else if (value !== false && value != null) element.setAttribute(name, value);
  }
  element.append(...children.filter((child) => child != null && child !== false));
  return element;
}

function readSandbox() {
  const valid = (id) => /^[\w-]{1,64}$/.test(id ?? '');
  const asked = new URLSearchParams(location.search).get('sandbox');
  const saved = document.cookie.match(/(?:^|; )sandbox=([^;]+)/)?.[1];
  const id = valid(asked) ? asked : valid(saved) ? saved : `web-${Math.random().toString(36).slice(2, 12)}`;
  document.cookie = `sandbox=${id}; path=/; max-age=31536000; samesite=lax`;
  return id;
}
export const sandbox = readSandbox();

/** Our own addresses, with the domain that the privacy choice counts for. Empty on a copy at another address. */
export const publicDomain = new Map([['testersplayground.com', 'testersplayground.com'], ['practice-automation.o0lp.com', 'o0lp.com']]).get(location.hostname);

/** Calls the practice API. Never throws for an error status: check `ok`. */
export async function api(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method, signal,
    headers: { 'x-sandbox-id': sandbox, ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* Not every reply is JSON. */ }
  return { ok: response.ok, status: response.status, data, headers: response.headers };
}

/** Shows messages under the fields they belong to. Each field needs an element with id="<name>-error". */
export function showErrors(form, errors = []) {
  for (const place of $$('.error[id$="-error"]', form)) {
    const name = place.id.replace(/-error$/, '');
    const message = errors.find((error) => error.field.split('.').at(-1) === name)?.message ?? '';
    place.textContent = message;
    const input = form.elements[name];
    if (input instanceof Element) input.setAttribute('aria-invalid', String(Boolean(message)));
  }
}

const sandboxLabel = $('#sandbox-id');
if (sandboxLabel) {
  sandboxLabel.textContent = sandbox;
  $('#sandbox-reset').addEventListener('click', async () => {
    const { ok } = await api('/sandbox/reset', { method: 'POST' });
    $('#sandbox-status').textContent = ok ? 'Your data is back to how it started. Reload to see it.' : 'The reset did not work. Try again.';
  });
}

const themeToggle = $('#theme-toggle');
if (themeToggle) {
  const isDark = () => (document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  const label = () => { themeToggle.textContent = isDark() ? 'Light theme' : 'Dark theme'; };
  themeToggle.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('site-theme', next);
    label();
  });
  label();
}

const filter = $('#page-filter');
filter?.addEventListener('input', () => {
  const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const item of $$('[data-page]')) {
    item.hidden = !words.every((word) => item.textContent.toLowerCase().includes(word));
    if (!item.hidden) shown++;
  }
  for (const group of $$('.index-group')) group.hidden = !$('[data-page]:not([hidden])', group);
  $('#page-filter-status').textContent = shown ? `${shown} ${shown === 1 ? 'page' : 'pages'}` : 'No pages match.';
});

/** Reads and writes what this visitor has done. It stays in their browser. */
export const saved = {
  get: (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set: (key, value) => localStorage.setItem(key, JSON.stringify(value)),
};

const checks = $$('[data-check]');
const checkText = (box) => box.closest('li').textContent.trim();
const checkKey = `ticked:${location.pathname}`;
for (const box of checks) {
  box.checked = saved.get(checkKey, []).includes(checkText(box));
  box.addEventListener('change', () => saved.set(checkKey, checks.filter((each) => each.checked).map(checkText)));
}

// People at the first address learn about the new one. Nobody is sent there by itself: tests use the first address, and what people ticked is saved there.
if (location.hostname === 'practice-automation.o0lp.com' && !navigator.webdriver) {
  byId('site-footer').append(h('a', { 'data-testid': 'new-address-link', href: `https://testersplayground.com${location.pathname}` }, 'New address: testersplayground.com'));
}
