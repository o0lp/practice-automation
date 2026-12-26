// lesson:first-test
import { expect, test } from '@playwright/test';

test('clicking the button shows a message', async ({ page }) => {
  await page.goto('/practice/buttons');

  await page.getByTestId('click').click();

  await expect(page.getByTestId('click-result')).toHaveText('You clicked.');
});
// end:first-test
