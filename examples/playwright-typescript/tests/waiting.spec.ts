import { expect, test } from '../practice-test';

test('waits for what the user waits for', async ({ page }) => {
  await page.goto('/practice/dynamic-loading');

  // lesson:waits
  await page.getByTestId('add-new').click();

  // Checks again and again until it is true, for up to 5 seconds.
  await expect(page.getByTestId('new-message')).toBeVisible();

  // Something slower than usual gets its own limit.
  await page.getByTestId('random-start').click();
  await expect(page.getByTestId('random-result')).toHaveText('Done.', { timeout: 10_000 });
  // end:waits
});
