import { readFileSync, readdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import { PIPELINES } from '../scripts/pipelines.mjs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const examples: Record<string, { install: string[]; smoke: string; all: string }> = JSON.parse(read('../examples/examples.json'));
const lessons = readdirSync(new URL('../site/learn', import.meta.url)).filter((file) => file.endsWith('.html')).map((file) => file.replace('.html', ''));

for (const slug of ['', ...lessons]) {
  test(`${slug || 'the course overview'} loads cleanly and is accessible`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
    await page.goto(slug ? `/learn/${slug}` : '/learn');
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
    expect(problems).toEqual([]);
    expect(await page.locator('main').textContent()).not.toMatch(/\{\{\w/);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
  });
}

test('the chosen language shows in every lesson', async ({ page }) => {
  await page.goto('/learn');
  await page.getByTestId('language').selectOption('Python with Selenium');
  await page.goto('/learn/page-objects');
  await expect(page.getByTestId('code-page-object').getByTestId('code-text').filter({ visible: true })).toContainText('class LoginPage:');
  await page.getByTestId('code-component').getByTestId('code-language').selectOption('Java with Playwright');
  await expect(page.getByTestId('code-page-object').getByTestId('code-text').filter({ visible: true })).toContainText('public class LoginPage {');
  await page.getByTestId('next-lesson').click();
  await expect(page.getByTestId('code-base').getByTestId('code-text').filter({ visible: true })).toContainText('@UsePlaywright');
});

test('each language has the code for every shared example', async ({ request }) => {
  // The toolkit and its template are C# packages, so they exist only there.
  for (const slug of lessons) {
    const html = await (await request.get(`/learn/${slug}`)).text();
    for (const block of html.split('<div class="code" ').slice(1)) {
      if (/^data-testid="code-(toolkit|template)"/.test(block)) continue;
      const languages = new Set([...block.matchAll(/data-language="([^"]+)"/g)].map(([, language]) => language));
      const expected = Object.keys(examples).filter((name) => name !== 'cypress-javascript' || !block.startsWith('data-testid="code-parallel"'));
      expect([...languages].sort(), `${slug}: ${block.slice(0, 40)}`).toEqual(expected.sort());
    }
  }
});

test('pipelines show for each system and use the commands that CI runs', async ({ page }) => {
  await page.goto('/learn/run-tests-in-a-pipeline');
  const block = page.getByTestId('code-pipelines');
  await block.getByTestId('code-language').selectOption('playwright-python');
  await block.getByTestId('code-system').selectOption('Jenkins');
  await expect(block.getByTestId('code-text').filter({ visible: true })).toContainText("sh 'pytest -m smoke'");
  for (const example of Object.values(examples)) {
    for (const write of Object.values(PIPELINES)) for (const command of [...example.install, example.smoke, example.all]) expect(write(example)).toContain(command);
  }
});

test('code can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/learn/your-first-test');
  const block = page.getByTestId('code-first-test');
  await block.getByTestId('code-language').selectOption('playwright-typescript');
  await block.getByTestId('code-copy').click();
  await expect(block.getByTestId('code-copy')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("test('clicking the button shows a message'");
});

test('quizzes answer, and ticked tasks and finished lessons are remembered', async ({ page }) => {
  await page.goto('/learn/plan-what-to-test');
  const question = page.getByTestId('question').first();
  await question.getByLabel('1 and 100').check();
  await expect(question.getByTestId('question-result')).toContainText('Not quite');
  await question.getByLabel('9 and 10').check();
  await expect(question.getByTestId('question-result')).toContainText('Right.');
  await page.getByTestId('task-done').nth(1).check();
  await page.getByTestId('lesson-done').click();
  await page.reload();
  await expect(page.getByTestId('task-done').nth(1)).toBeChecked();
  await expect(page.getByTestId('task-done').first()).not.toBeChecked();
  await expect(page.getByTestId('lesson-done')).toHaveText('Done');
  await page.goto('/learn');
  await expect(page.getByTestId('course-progress')).toHaveText(`1 of ${lessons.length} lessons done.`);
  await expect(page.getByTestId('lesson-state').filter({ visible: true })).toHaveCount(1);
});

test('every quiz answer exists', async ({ page }) => {
  for (const slug of lessons) {
    await page.goto(`/learn/${slug}`);
    for (const question of await page.getByTestId('question').all()) {
      await question.getByTestId('option').nth(Number(await question.getAttribute('data-answer'))).check();
      await expect(question.getByTestId('question-result')).toContainText('Right.');
    }
  }
});

test('things to test can be ticked off on a practice page', async ({ page, visit }) => {
  await visit('buttons');
  await page.getByTestId('scenario-done').first().check();
  await page.reload();
  await expect(page.getByTestId('scenario-done').first()).toBeChecked();
});

test('the locator playground solves each exercise', async ({ page }) => {
  await page.goto('/learn/find-locators');
  const [kind, input, result] = [page.getByTestId('playground-kind'), page.getByTestId('playground-input'), page.getByTestId('playground-result')];
  await input.fill('tr');
  await expect(result).toContainText('You need 3.');
  await input.fill('tr[');
  await expect(result).toContainText('isn’t valid CSS');
  for (const [type, locator] of [
    ['css', '[data-testid="order"]'],
    ['testid', 'orders'],
    ['testid', 'order-status'],
    ['xpath', '//tr[@data-testid="order"][contains(., "Ben")]'],
    ['xpath', '//tr[@data-testid="order"][contains(., "Chen")]//button'],
  ] as const) {
    await kind.selectOption(type);
    await input.fill(locator);
    await expect(result).toContainText('Solved.');
    if (locator.includes('Ben')) { await input.fill('//tr[@data-testid="order"][2]'); await expect(result).toContainText('without a position'); }
    await page.getByTestId('playground-skip').click();
  }
});

test('the coverage tracker counts, remembers and exports', async ({ page }) => {
  await page.goto('/learn/full-regression');
  await expect(page.getByTestId('tracker-row')).toHaveCount(60);
  await page.getByLabel('Checkboxes and radio buttons, smoke').check();
  await page.getByLabel('Checkboxes and radio buttons, regression').check();
  await page.reload();
  await expect(page.getByTestId('tracker-total')).toHaveText('Regression: 1 of 60 pages. Smoke: 1.');
  await page.getByTestId('tracker-group').selectOption('Sign-in');
  expect(await page.getByTestId('tracker-row').count()).toBeLessThan(15);
  const download = page.waitForEvent('download');
  await page.getByTestId('tracker-download').click();
  const csv = readFileSync(await (await download).path(), 'utf8');
  expect(csv).toMatch(/"Checkboxes and radio buttons","\/practice\/checkboxes-and-radios",.*"yes","yes"/);
});

test('the bug report builder checks and exports a report', async ({ page }) => {
  await page.goto('/learn/report-bugs');
  const missing = page.locator('[data-testid="report-check"][data-passed="false"]');
  await expect(missing).toHaveCount(9);
  await page.getByTestId('report-title').fill('Broken');
  await page.getByTestId('report-actual').fill("It doesn't work.");
  await expect(missing).toHaveCount(9);
  await page.getByTestId('report-example').click();
  await expect(missing).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('report-preview')).toContainText('2. Enter 30 as the age and 10 as the number of tickets');
  const download = page.waitForEvent('download');
  await page.getByTestId('report-download').click();
  expect(readFileSync(await (await download).path(), 'utf8')).toContain('# Order of exactly 10 tickets gets no group discount');
  await page.getByTestId('report-clear').click();
  await expect(missing).toHaveCount(9);
});

test('the example bug report is true', async ({ visit, page }) => {
  await visit('bug-hunt');
  await page.getByTestId('count').fill('10');
  await page.getByTestId('calculate').click();
  await expect(page.getByTestId('total')).toContainText('$200');
  await page.getByTestId('fixed').check();
  await page.getByTestId('calculate').click();
  await expect(page.getByTestId('total')).toContainText('$180.00');
});

test('the inspector shows an element without pressing it', async ({ page, visit }) => {
  await visit('todo-list');
  await page.getByTestId('inspect-toggle').click();
  await page.getByTestId('inspect-tool').selectOption('Java with Playwright');
  const row = page.getByTestId('todo').filter({ hasText: 'Choose reliable locators' });
  await row.getByTestId('delete-todo').click();
  await expect(page.getByTestId('inspect-id')).toHaveText('delete-todo');
  await expect(page.getByTestId('inspect-role')).toHaveText('button');
  await expect(page.getByTestId('inspect-locator-code').first()).toContainText('getByTestId("delete-todo")');
  await expect(page.getByTestId('todo')).toHaveCount(5);
  // The choice stays while the pointer moves to the panel.
  await page.getByTestId('page-title').hover();
  await expect(page.getByTestId('inspect-id')).toHaveText('delete-todo');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('inspector')).toHaveCount(0);
  await expect(page.getByTestId('inspect-toggle')).toBeFocused();
  await row.getByTestId('delete-todo').click();
  await expect(page.getByTestId('todo')).toHaveCount(4);
});

test('every suggested locator finds exactly the element it is for', async ({ page, visit }) => {
  test.slow();
  const wrong: string[] = [];
  for (const slug of ['buttons', 'todo-list', 'shop', 'data-grid', 'tables', 'login', 'bank', 'dropdowns', 'accessibility', 'tree-view']) {
    await visit(slug);
    const suggestions = await page.evaluate(async () => {
      const { describe } = await import('/assets/inspect.js' as string);
      return [...document.querySelectorAll('main [data-testid]')].filter((element) => (element as HTMLElement).checkVisibility()).map((element, index) => {
        element.setAttribute('data-check', String(index));
        const first = (tool: string) => describe(element, tool).locators.find(([label]: string[]) => label === 'By test id')?.[1];
        return { index, selenium: first('selenium-csharp'), playwright: first('playwright-typescript') };
      });
    });
    expect(suggestions.length).toBeGreaterThan(5);
    for (const { index, selenium, playwright } of suggestions) {
      if (!selenium) continue;
      const [, kind, quoted] = selenium.match(/^By\.(\w+)\((.*)\)$/s)!;
      const bySelenium = page.locator(`${kind === 'XPath' ? 'xpath=' : 'css:light='}${JSON.parse(quoted)}`);
      const byPlaywright = new Function('page', `return ${playwright}`)(page) as typeof bySelenium;
      for (const [tool, locator] of Object.entries({ bySelenium, byPlaywright })) {
        const found = await locator.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-check')));
        if (found.length !== 1 || found[0] !== String(index)) wrong.push(`${slug} ${tool} ${tool === 'bySelenium' ? selenium : playwright}: ${found.length}`);
      }
    }
  }
  expect(wrong).toEqual([]);
});

test('locator challenges show test ids only when asked', async ({ page, visit }) => {
  await visit('locator-challenges');
  await expect(page.locator('#challenges button[data-testid]')).toHaveCount(0);
  await page.getByTestId('testids-link').click();
  for (let number = 1; number <= 8; number++) await page.getByTestId(`challenge-${number}-answer`).click();
  await expect(page.getByTestId('score')).toHaveText('8 of 8 solved');
});
