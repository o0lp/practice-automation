import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

const names = (folder: string, type: string) => readdirSync(new URL(`../site/${folder}`, import.meta.url)).filter((file) => file.endsWith(type)).map((file) => file.replace(type, ''));
const pages = names('reference', '.html');
const terms: { id: string }[] = JSON.parse(readFileSync(new URL('../site/reference/glossary.json', import.meta.url), 'utf8')).flatMap((topic: { terms: unknown[] }) => topic.terms);

for (const slug of pages) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${slug} loads cleanly and is accessible in the ${colorScheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
      await page.goto(`/${slug}`);
      await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
      expect(problems).toEqual([]);
      expect(await page.locator('main').textContent()).not.toMatch(/\{\{(code|diagram|glossary|termCount)/);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
    });
  }
}

test('links to a place on a page lead to one', async ({ page }) => {
  const ids: Record<string, Set<string>> = {};
  const links = new Set<string>();
  for (const slug of pages) {
    await page.goto(`/${slug}`);
    const all = await page.locator('[id]').evaluateAll((elements) => elements.map((element) => element.id));
    expect(all.filter((id, index) => all.indexOf(id) !== index), slug).toEqual([]);
    ids[`/${slug}`] = new Set(all);
    for (const link of await page.locator('main a[href*="#"]').evaluateAll((elements) => elements.map((element) => { const { pathname, hash } = element as HTMLAnchorElement; return pathname + hash; }))) links.add(link);
  }
  expect([...links].filter((link) => { const [path, id] = link.split('#'); return ids[path!] && !ids[path!]!.has(id!); })).toEqual([]);
});

test('every diagram is used, drawn and described', async ({ page }) => {
  const seen: string[] = [];
  for (const slug of pages) {
    await page.goto(`/${slug}`);
    for (const diagram of await page.locator('.diagram').all()) {
      seen.push((await diagram.getAttribute('data-testid'))!.replace('diagram-', ''));
      const image = diagram.getByTestId('diagram-image');
      expect(await image.locator('text').count()).toBeGreaterThan(2);
      expect((await image.getAttribute('aria-label'))!.length).toBeGreaterThan(60);
    }
  }
  // Two pages may show the same one.
  expect([...new Set(seen)].sort()).toEqual(names('diagrams', '.mmd').sort());
});

test('search engines can read each term', async ({ request }) => {
  const html = await (await request.get('/glossary')).text();
  const { hasDefinedTerm } = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!);
  expect(hasDefinedTerm.map(({ url }: { url: string }) => url.split('#')[1])).toEqual(terms.map(({ id }) => id));
});

test('the README gives the right number of terms', () => {
  expect(readFileSync(new URL('../README.md', import.meta.url), 'utf8')).toContain(`a glossary of ${terms.length} terms`);
});

test('a link to a term works while the filter hides it', async ({ page }) => {
  await page.goto('/glossary');
  await page.getByTestId('term-filter').fill('flaky');
  await expect(page.getByTestId('term-status')).toHaveText('1 term');
  await page.locator('#flaky-test').getByRole('link', { name: 'Retry' }).click();
  await expect(page.locator('#retry')).toBeInViewport();
  await expect(page.getByTestId('term-filter')).toHaveValue('');
});
