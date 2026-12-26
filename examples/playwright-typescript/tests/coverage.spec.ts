// lesson:coverage
import { expect, test } from '../practice-test';

// One quick check of every page. New pages join by themselves.
test('every page opens', { tag: '@regression' }, async ({ page, api }) => {
  test.setTimeout(120_000);
  const { pages } = await (await api.get('/catalog.json')).json();

  for (const { path, title } of pages) {
    await page.goto(path);
    await expect(page.getByTestId('page-title')).toHaveText(title);
  }
});
// end:coverage
