import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const lessons = readdirSync(new URL('../site/learn', import.meta.url)).filter((file) => file.endsWith('.html')).map((file) => file.replace('.html', ''));
const reference = readdirSync(new URL('../site/reference', import.meta.url)).filter((file) => file.endsWith('.html')).map((file) => `/${file.replace('.html', '')}`);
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
  for (const slug of [...slugs, '../learn', ...lessons.map((lesson) => `../learn/${lesson}`), ...reference.map((path) => `..${path}`)]) {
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
  for (const path of ['/', '/learn', '/guide', '/api-docs', ...reference, ...lessons.map((slug) => `/learn/${slug}`), ...slugs.map((slug) => `/practice/${slug}`)]) {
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
  const tile = page.getByTestId('site-logo').locator('rect');
  await expect(tile).toHaveCSS('fill', 'rgb(12, 107, 88)');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(tile).toHaveCSS('fill', 'rgb(99, 205, 178)');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

/** Everything a test might want to find. Text inside a paragraph, such as bold words, belongs to that paragraph. */
const FINDABLE = 'a, button, input, select, option, textarea, summary, details, output, dialog, form, label, table, thead, tbody, tr, th, td, img, canvas, iframe, h1, h2, h3, p, ul, ol, li, dl, dt, dd, pre, section, article, aside, nav, header, footer, main, progress, meter, video, audio, [role]';

for (const [name, paths] of Object.entries({
  'practice pages': slugs.map((slug) => (slug === 'locator-challenges' ? `/practice/${slug}?testids=on` : `/practice/${slug}`)),
  'other pages': ['/', '/learn', '/guide', '/api-docs', '/no-such-page', ...reference, ...lessons.map((slug) => `/learn/${slug}`)],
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

test('every page links to both ways to support the site, its disclaimer and the privacy policy, and has the copyright notice', async ({ page, visit }) => {
  await visit('buttons');
  await expect(page.getByTestId('github-sponsors')).toHaveAttribute('href', 'https://github.com/sponsors/o0lp');
  await expect(page.getByTestId('buy-me-a-coffee')).toHaveAttribute('href', 'https://buymeacoffee.com/greggismonb');
  await expect(page.getByTestId('contact-link')).toHaveAttribute('href', 'https://o0lp.com/contact?about=practice-automation');
  await expect(page.getByTestId('legal-link')).toHaveAttribute('href', 'https://o0lp.com/legal#practice-automation');
  await expect(page.getByTestId('privacy-link')).toHaveAttribute('href', 'https://o0lp.com/privacy');
  await expect(page.getByTestId('copyright')).toHaveText('© 2026 o0lp');
});

test('pages ask the network not to add anything to them', async ({ request }) => {
  // Without this, Cloudflare adds an analytics script that the content security policy blocks.
  for (const path of ['/', '/learn', '/practice/buttons']) {
    const response = await request.get(path);
    expect(response.headers()['cache-control'], path).toBe('public, max-age=0, must-revalidate, no-transform');
    expect(await response.text(), path).not.toContain('cloudflareinsights');
  }
});

test('search engines get a sitemap, and a title, description and address for each page in it', async ({ request }) => {
  const { homepage } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${homepage}/sitemap.xml`);
  const addresses = [...(await (await request.get('/sitemap.xml')).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
  expect(addresses.map((address) => address.replace(homepage, '')).sort()).toEqual(['/', '/learn', '/guide', '/api-docs', ...reference, ...lessons.map((slug) => `/learn/${slug}`), ...slugs.map((slug) => `/practice/${slug}`)].sort());

  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const address of addresses) {
    const html = await (await request.get(address.replace(homepage, ''))).text();
    const read = (pattern: RegExp) => html.match(pattern)?.[1] ?? '';
    expect(read(/<link rel="canonical" href="(.*?)">/), address).toBe(address);
    expect(read(/<meta property="og:url" content="(.*?)">/), address).toBe(address);
    expect(html, address).not.toContain('content="noindex"');
    const [title, description] = [read(/<title>(.*?)<\/title>/), read(/<meta name="description" content="(.*?)">/)];
    expect(title.length, address).toBeGreaterThan(20);
    expect(title, address).toContain('Testers Playground');
    expect(description.length, address).toBeGreaterThan(80);
    expect(title + description, address).not.toContain('{{');
    titles.add(title);
    descriptions.add(description);
    const data = read(/<script type="application\/ld\+json">(.*?)<\/script>/);
    if (data) expect(JSON.parse(data)['@context'], address).toBe('https://schema.org');
  }
  // People's tests check titles, so each still starts with the name of its page.
  const { pages, lessons: course, reference: explained } = await (await request.get('/catalog.json')).json();
  for (const { title } of [...pages, ...course, ...explained, { title: 'Learn' }, { title: 'Guide' }, { title: 'API' }]) expect([...titles].some((full) => full.startsWith(title)), title).toBe(true);
  expect(titles.size).toBe(addresses.length);
  expect(descriptions.size).toBe(addresses.length);
});

test('Google gets an icon that it can show, and the name of the site', async ({ request }) => {
  // Google reads no SVG icons, and showed a blank globe instead for another o0lp site on 2026-12-28.
  const html = await (await request.get('/')).text();
  expect([...html.matchAll(/<link rel="icon" href="(.*?)"/g)].map(([, href]) => href)).toEqual(['/assets/icon-192.png']);
  const icon = await request.get('/assets/icon-192.png');
  expect(icon.headers()['content-type']).toBe('image/png');
  const bytes = await icon.body();
  expect([bytes.readInt32BE(16), bytes.readInt32BE(20)]).toEqual([192, 192]);
  expect(JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!)).toMatchObject({ '@type': 'WebSite', name: 'Testers Playground', url: 'https://testersplayground.com/' });
});

test('search engines and Google’s ads know the site by its new address', async ({ request }) => {
  const start = await (await request.get('/')).text();
  expect(start).toContain('<meta name="google-adsense-account" content="ca-pub-5584593200127645">');
  expect(await (await request.get('/ads.txt')).text()).toBe('google.com, pub-5584593200127645, DIRECT, f08c47fec0942fa0\n');
  expect(await (await request.get('/guide')).text()).toContain('<link rel="canonical" href="https://testersplayground.com/guide">');
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://testersplayground.com/sitemap.xml');
  const addresses = [...(await (await request.get('/sitemap.xml')).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => new URL(address!).origin);
  expect(new Set(addresses)).toEqual(new Set(['https://testersplayground.com']));
});

test('link previews have a picture, and parts of pages stay out of search results', async ({ request }) => {
  const image = await request.get('/assets/share.png');
  expect(image.headers()['content-type']).toBe('image/png');
  expect((await request.get('/frames/child')).headers()['x-robots-tag']).toBe('noindex');
  expect(await (await request.get('/practice/nope')).text()).toContain('<meta name="robots" content="noindex">');
});

// The first address is in people's tests, so the site keeps answering there.
for (const [site, domain] of [['https://testersplayground.com', 'testersplayground.com'], ['https://practice-automation.o0lp.com', 'o0lp.com']] as const) test.describe(`analytics at ${site}`, () => {

  /** Opens the public address, served from the copy under test, and returns the Google requests it makes. */
  async function open(page: Page, baseURL: string, path: string) {
    const requests: string[] = [];
    await page.route(`${site}/**`, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace(site, baseURL) }) }));
    await page.route('https://www.googletagmanager.com/**', (route) => { requests.push(route.request().url()); return route.fulfill({ contentType: 'text/javascript', body: 'window.tagLoaded = true;' }); });
    await page.goto(site + path);
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
    return requests;
  }

  test('counts people, without cookies where they need consent', async ({ page, baseURL }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    const requests = await open(page, baseURL!, '/?sandbox=mine&utm_source=news');
    // The script only runs if the content security policy lets it.
    await page.waitForFunction(() => (window as any).tagLoaded);
    expect(requests).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-E60BNN29BN']);
    const calls = await page.evaluate(() => (window as any).dataLayer.map((call: IArguments) => [...call]));
    expect(calls[0]).toEqual(['consent', 'default', expect.objectContaining({ analytics_storage: 'granted', ad_storage: 'denied' })]);
    expect(calls[1]).toEqual(['consent', 'default', expect.objectContaining({ analytics_storage: 'denied', region: expect.arrayContaining(['DE', 'GB', 'CH']) })]);
    expect(calls.at(-1)).toEqual(['config', 'G-E60BNN29BN', expect.objectContaining({ page_location: `${site}/?utm_source=news` })]);
  });

  test('stays out of automated browsers', async ({ page, baseURL }) => {
    expect(await open(page, baseURL!, '/')).toEqual([]);
    expect(await page.evaluate(() => 'dataLayer' in window)).toBe(false);
  });

  test('a visitor who said no on a page with ads is not counted anywhere', async ({ page, baseURL, context }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await context.addCookies([{ name: 'o0lp_privacy', value: 'denied', domain: `.${domain}`, path: '/' }]);
    expect(await open(page, baseURL!, '/')).toEqual([]);
  });

  test('a visitor can refuse on a page without ads, and change that later', async ({ page, baseURL, context }) => {
    await open(page, baseURL!, '/practice/buttons');
    await expect(page.getByTestId('privacy-choices')).toHaveCount(0);

    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    const requests = await open(page, baseURL!, '/practice/buttons');
    expect(requests).toHaveLength(1);
    await context.addCookies([
      { name: '_ga', value: '1', domain: `.${domain}`, path: '/' },
      { name: '_ga_E60BNN29BN', value: '1', domain: `.${new URL(site).hostname}`, path: '/' },
    ]);
    const answer = async (id: string, value: string) => {
      await page.getByTestId('privacy-choices').click();
      await Promise.all([page.waitForEvent('load'), page.getByTestId(id).click()]);
      await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
      const cookies = (await context.cookies(site)).filter(({ name }) => /^(_ga|o0lp_privacy)/.test(name));
      expect(cookies.map(({ name, value, domain }) => `${name}=${value} ${domain}`)).toEqual([`o0lp_privacy=${value} .${domain}`]);
    };
    await answer('privacy-denied', 'denied');
    expect(requests, 'after refusing').toHaveLength(1);
    await answer('privacy-granted', 'granted');
    expect(requests, 'after agreeing').toHaveLength(2);
  });

  test('only the first address tells people about the new one, and never a test', async ({ page, baseURL }) => {
    const link = page.getByTestId('new-address-link');
    await open(page, baseURL!, '/practice/buttons?sandbox=mine');
    await expect(link).toHaveCount(0);
    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await open(page, baseURL!, '/practice/buttons?sandbox=mine');
    if (domain === 'o0lp.com') await expect(link).toHaveAttribute('href', 'https://testersplayground.com/practice/buttons');
    else await expect(link).toHaveCount(0);
  });

  test('people are offered a tour once, on the start page only', async ({ page, baseURL }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    const question = page.getByTestId('tour-question');
    for (const path of ['/practice/buttons', '/learn', '/guide']) {
      await open(page, baseURL!, path);
      await page.waitForTimeout(900);
      await expect(question, path).toHaveCount(0);
    }
    await open(page, baseURL!, '/');
    await expect(question).toContainText('4 short steps');
    const scan = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect((await scan()).violations).toEqual([]);
    await page.getByTestId('tour-yes').click();
    for (const title of ['Learn step by step', 'Find something to practise', 'Test an API too', 'Get a locator']) {
      await expect(page.getByTestId('tour-title')).toHaveText(title);
      expect((await scan()).violations).toEqual([]);
      expect(await page.evaluate(() => [...document.querySelectorAll('.tour, .tour *, .tour-spot')].filter((element) => !(element as HTMLElement).dataset.testid).map((element) => element.outerHTML))).toEqual([]);
      await page.getByTestId(title === 'Get a locator' ? 'tour-done' : 'tour-next').click();
    }
    await open(page, baseURL!, '/');
    await page.waitForTimeout(900);
    await expect(question).toHaveCount(0);
  });

  // Cypress doesn't say that it drives the browser, but it opens a site inside its own page.
  test('no test finds the offer of a tour in its way', async ({ page, baseURL }) => {
    await open(page, baseURL!, '/');
    await page.waitForTimeout(900);
    await expect(page.getByTestId('tour-question')).toHaveCount(0);
    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await open(page, baseURL!, '/practice/buttons');
    await page.evaluate(() => { const frame = document.createElement('iframe'); frame.name = 'like-cypress'; frame.src = '/'; document.body.append(frame); });
    const inside = page.frameLocator('iframe[name=like-cypress]');
    await expect(inside.locator('html')).toHaveAttribute('data-ready', 'true');
    await page.waitForTimeout(900);
    await expect(inside.getByTestId('tour-question')).toHaveCount(0);
  });

  test('pages with ads load the shared script for people, and nothing in automated browsers', async ({ page, baseURL }) => {
    const shared: string[] = [];
    await page.route('https://o0lp.com/**', (route) => { shared.push(route.request().url()); return route.fulfill({ contentType: 'text/javascript', body: '' }); });
    expect(await open(page, baseURL!, '/guide')).toEqual([]);
    await expect(page.getByTestId('privacy-choices')).toHaveCount(0);
    expect(shared).toEqual([]);

    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await page.reload();
    await expect(page.getByTestId('privacy-choices')).toBeVisible();
    await expect.poll(() => shared).toEqual(['https://o0lp.com/shared/site.js']);
  });
});

test('ads are only on pages that people read', async ({ request }) => {
  const ads = async (path: string) => {
    const response = await request.get(path);
    const policy = response.headers()['content-security-policy'];
    const [visitors, analytics] = await response.text().then((html) => [html.includes('/assets/visitors.js'), html.includes('/assets/analytics.js')]);
    expect(visitors, path).toBe(!analytics);
    // Two policies would both apply, and the strict one would block the ads.
    expect(policy.match(/object-src/g), path).toHaveLength(1);
    expect(policy.includes("default-src 'self'"), path).toBe(!visitors);
    return visitors;
  };
  for (const path of ['/guide', '/learn', '/learn/test-data', ...reference]) expect(await ads(path), path).toBe(true);
  for (const path of ['/', '/api-docs', '/learn/find-locators', ...slugs.map((slug) => `/practice/${slug}`)]) expect(await ads(path), path).toBe(false);
});

test('analytics stays off on a copy at another address', async ({ page, baseURL }) => {
  test.skip(/\/\/(testersplayground\.com|practice-automation\.o0lp\.com)/.test(baseURL!), 'This is one of our addresses.');
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  expect(await page.evaluate(() => 'dataLayer' in window)).toBe(false);
});
