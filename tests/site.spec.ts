import { readdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

const lessons = readdirSync(new URL('../site/learn', import.meta.url)).filter((file) => file.endsWith('.html')).map((file) => file.replace('.html', ''));
const slugs = readdirSync(new URL('../site/pages', import.meta.url)).filter((file) => file.endsWith('.html')).map((file) => file.replace('.html', ''));

for (const slug of slugs) {
  test(`${slug} loads cleanly and is accessible`, async ({ page, visit }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
    await visit(slug);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // The links page shows a broken image on purpose. Being signed out is a 401 on the account page.
    const expected = { links: /404/, account: /401/ }[slug];
    expect(problems.filter((problem) => !expected?.test(problem))).toEqual([]);

    const scan = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('[data-testid="bad-form"]').exclude('iframe');
    const { violations } = await scan.analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('no page is wider than a phone', async ({ page, visit }) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 700 });
  const wide = [];
  for (const slug of [...slugs, '../learn', ...lessons.map((lesson) => `../learn/${lesson}`)]) {
    await visit(slug);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(slug);
  }
  expect(wide).toEqual([]);
});

test('the catalogue lists every page and the home page links to each', async ({ page, request }) => {
  const { pages } = await (await request.get('/catalog.json')).json();
  expect(pages.map((entry: any) => entry.slug).sort()).toEqual([...slugs].sort());
  await page.goto('/');
  for (const entry of pages) await expect(page.locator('main').locator(`a[href="${entry.path}"]`)).toHaveCount(1);
  await page.getByTestId('page-filter').fill('iframe');
  await expect(page.locator('[data-page]:visible')).toHaveCount(1);
});

test('links between pages work', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of ['/', '/learn', '/guide', '/api-docs', ...lessons.map((slug) => `/learn/${slug}`), ...slugs.map((slug) => `/practice/${slug}`)]) {
    await page.goto(path);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')!))) seen.add(href);
  }
  const broken = [];
  for (const href of seen) if (!/no-such-page|status\/500|schemes\/basic/.test(href) && !(await request.get(href)).ok()) broken.push(href);
  expect(broken).toEqual([]);
});

test('unknown pages show the 404 page', async ({ page }) => {
  expect((await page.goto('/practice/nope'))?.status()).toBe(404);
  await expect(page.getByTestId('not-found')).toBeVisible();
});

test('the API page lists routes and calls them', async ({ page }) => {
  await page.goto('/api-docs');
  await page.getByRole('heading', { name: 'HTTP basics' }).click();
  await page.getByText('Check that the API is up').click();
  await page.getByRole('button', { name: 'Execute' }).click();
  await expect(page.locator('.live-responses-table').getByText('"status": "ok"')).toBeVisible();
});

test('the sandbox follows the address and can be reset', async ({ page, api, sandbox }) => {
  await api.post('/api/todos', { data: { title: 'Only here' } });
  await page.goto(`/practice/todo-list?sandbox=${sandbox}`);
  await expect(page.getByText('Only here')).toBeVisible();
  await expect(page.getByTestId('sandbox-id')).toHaveText(sandbox);
  await page.getByTestId('sandbox-reset').click();
  await expect(page.locator('#sandbox-status')).toContainText('back to how it started');
  await page.goto('/practice/todo-list');
  await expect(page.getByTestId('todo')).toHaveCount(5);
});

test('the theme is remembered', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

/** Everything a test might want to find. Text inside a paragraph, such as bold words, belongs to that paragraph. */
const FINDABLE = 'a, button, input, select, option, textarea, summary, details, output, dialog, form, label, table, thead, tbody, tr, th, td, img, canvas, iframe, h1, h2, h3, p, ul, ol, li, dl, dt, dd, pre, section, article, aside, nav, header, footer, main, progress, meter, video, audio, [role]';

for (const [name, paths] of Object.entries({
  'practice pages': slugs.map((slug) => (slug === 'locator-challenges' ? `/practice/${slug}?testids=on` : `/practice/${slug}`)),
  'other pages': ['/', '/learn', '/guide', '/api-docs', '/no-such-page', ...lessons.map((slug) => `/learn/${slug}`)],
})) {
  test(`every element on the ${name} has a test id`, async ({ page }) => {
    test.slow();
    const missing = [];
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
      // Swagger UI draws the list of API routes and has no test ids of its own.
      missing.push(...await page.locator(`:is(${FINDABLE}):not([data-testid]):not(#swagger *):not(svg *)`).evaluateAll((elements, path) => elements.map((element) => `${path} ${element.outerHTML.slice(0, 90)}`), path));
    }
    expect(missing).toEqual([]);
  });
}

test('every page links to both ways to support the site', async ({ page, visit }) => {
  await visit('buttons');
  await expect(page.getByTestId('github-sponsors')).toHaveAttribute('href', 'https://github.com/sponsors/o0lp');
  await expect(page.getByTestId('buy-me-a-coffee')).toHaveAttribute('href', 'https://buymeacoffee.com/greggismonb');
});

test('pages ask the network not to add anything to them', async ({ request }) => {
  // Without this, Cloudflare adds an analytics script that the content security policy blocks.
  for (const path of ['/', '/learn', '/practice/buttons']) {
    const response = await request.get(path);
    expect(response.headers()['cache-control'], path).toBe('public, max-age=0, must-revalidate, no-transform');
    expect(await response.text(), path).not.toContain('cloudflareinsights');
  }
});

test('only pages that people read can count visits or show ads', async ({ request }) => {
  const ads = async (path: string) => {
    const response = await request.get(path);
    const policy = response.headers()['content-security-policy'];
    // Two policies would both apply, and the strict one would block the ads.
    expect(policy.match(/object-src/g), path).toHaveLength(1);
    const tag = (await response.text()).match(/visitors\.js" data-ads="(\w+)"/)?.[1] ?? 'none';
    expect(policy.includes("default-src 'self'"), path).toBe(tag !== 'true');
    // The older address keeps the strict policy on the home page, and visitors.js does nothing there.
    if (!response.url().includes('.workers.dev/')) expect(policy.includes('google'), path).toBe(tag === 'false');
    return tag;
  };
  expect(await ads('/')).toBe('false');
  for (const path of ['/guide', '/learn', '/learn/test-data']) expect(await ads(path), path).toBe('true');
  for (const path of ['/api-docs', '/learn/find-locators', ...slugs.map((slug) => `/practice/${slug}`)]) expect(await ads(path), path).toBe('none');
});

test('automated browsers get no analytics, no ads and nothing extra on the page', async ({ page }) => {
  await page.route(/^https:\/\/practice-automation\.o0lp\.com\//, async (route) => {
    const { pathname } = new URL(route.request().url());
    await route.fulfill({ response: await page.request.get(pathname) });
  });
  const outside: string[] = [];
  await page.route(/^https:\/\/(?!practice-automation\.)/, (route) => { outside.push(route.request().url()); return route.fulfill({ contentType: 'text/javascript', body: '' }); });
  await page.goto('https://practice-automation.o0lp.com/guide');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByTestId('privacy-choices')).toHaveCount(0);
  expect(outside).toEqual([]);

  // The same page for a person.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await page.reload();
  await expect(page.getByTestId('privacy-choices')).toBeVisible();
  await expect(page.locator('script[src="https://o0lp.com/shared/site.js"]')).toHaveAttribute('data-ads', 'true');
  expect(outside).toEqual(['https://o0lp.com/shared/site.js']);
});

test('search engines get one address for each page', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/', '/guide', '/practice/buttons', '/learn/test-data']) {
    expect(sitemap).toContain(`<loc>https://practice-automation.o0lp.com${path}</loc>`);
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://practice-automation.o0lp.com${path}`);
  }
  expect(await (await request.get('/no-such-page')).text()).toContain('noindex');
});
