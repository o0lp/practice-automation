import { expect, test } from '../practice-test';

test('finds one row among many', async ({ page }) => {
  await page.goto('/practice/todo-list');

  // lesson:locators
  // By test id: made for tests, so a new design doesn't break it.
  const title = page.getByTestId('new-title');

  // By role and name: how a person or a screen reader finds it.
  const add = page.getByRole('button', { name: 'Add', exact: true });

  // One row among many: find the row by its text, then look inside it.
  const row = page.getByTestId('todo').filter({ hasText: 'Choose reliable locators' });
  const remove = row.getByTestId('delete-todo');
  // end:locators

  await title.fill('Learn locators');
  await add.click();
  await remove.click();
  await expect(row).toHaveCount(0);
  await expect(page.getByTestId('todo')).toHaveCount(5);
});
