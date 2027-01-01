import { readFile } from 'node:fs/promises';
import { expect, test, totp } from './fixtures';

test.describe('elements', () => {
  test('text inputs echo, mask and count', async ({ page, visit }) => {
    await visit('text-inputs');
    await page.getByLabel('Full name').fill('Ada');
    await expect(page.getByTestId('echo')).toHaveText('Full name: Ada');
    await page.getByTestId('masked').pressSequentially('5551234567');
    await expect(page.getByTestId('masked')).toHaveValue('(555) 123-4567');
    await page.getByTestId('reveal').click();
    await expect(page.getByTestId('password')).toHaveAttribute('type', 'text');
    await page.getByTestId('message').fill('Hello');
    await expect(page.getByTestId('count')).toHaveText('5 of 200 characters');
  });

  test('checkboxes, radios and the switch', async ({ page, visit }) => {
    await visit('checkboxes-and-radios');
    await expect(page.getByTestId('all-toppings')).toHaveJSProperty('indeterminate', true);
    await page.getByTestId('all-toppings').check();
    await expect(page.getByTestId('toppings-result')).toHaveText('Mushroom, Olive, Pepper');
    await page.getByLabel('Express').check();
    await expect(page.getByTestId('speed-result')).toHaveText('Express');
    await page.getByRole('switch').press('Space');
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });

  test('dropdowns, linked and searchable', async ({ page, visit }) => {
    await visit('dropdowns');
    await page.getByLabel('Country').selectOption('Japan');
    await page.getByLabel('City').selectOption('Osaka');
    await expect(page.getByTestId('town-result')).toHaveText('Osaka, Japan');
    await page.getByRole('combobox', { name: 'Colour' }).fill('bl');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('colour-result')).toHaveText('You chose Blue.');
    await page.getByRole('combobox', { name: 'Colour' }).fill('te');
    await page.getByRole('option', { name: 'Teal' }).click();
    await expect(page.getByTestId('colour-result')).toHaveText('You chose Teal.');
  });

  test('buttons answer each kind of click', async ({ page, visit }) => {
    await visit('buttons');
    const result = page.getByTestId('click-result');
    await page.getByTestId('double-click').dblclick();
    await expect(result).toHaveText('You double-clicked.');
    await page.getByTestId('right-click').click({ button: 'right' });
    await expect(result).toHaveText('You right-clicked.');
    await page.getByTestId('long-press').click({ delay: 1100 });
    await expect(result).toHaveText('You held the button.');
    await page.getByTestId('start-enable').click();
    await page.getByTestId('enabled-later').click();
    await expect(page.getByTestId('enabled-result')).toHaveText('You waited and clicked.');
    await page.getByTestId('start-cover').click();
    await page.getByTestId('covered').click();
    await expect(page.getByTestId('cover')).toBeHidden();
    await expect(page.getByTestId('covered-result')).toHaveText('You reached the button.');
  });

  test('sliders move by key and by mouse', async ({ page, visit }) => {
    await visit('sliders-and-steppers');
    await page.getByTestId('volume').fill('75');
    await expect(page.getByTestId('volume-result')).toHaveText('75');
    await page.getByTestId('handle').press('End');
    await expect(page.getByTestId('temperature')).toHaveText('30 °C');
    await page.getByTestId('handle').dragTo(page.getByTestId('track'));
    await expect(page.getByTestId('temperature')).toHaveText('20 °C');
    for (let i = 0; i < 4; i++) await page.getByTestId('more').click();
    await expect(page.getByTestId('more')).toBeDisabled();
    await page.getByTestId('star-4').check();
    await expect(page.getByTestId('rating-result')).toHaveText('4 out of 5');
  });

  test('the calendar picks weekdays', async ({ page, visit }) => {
    await page.clock.setFixedTime('2026-03-10T12:00:00');
    await visit('date-pickers');
    await page.getByTestId('open-calendar').click();
    await page.getByTestId('next-month').click();
    await expect(page.getByTestId('calendar-title')).toHaveText('April 2026');
    await expect(page.locator('[data-date="2026-04-04"]')).toBeDisabled();
    await page.getByRole('button', { name: 'Wednesday, April 15, 2026' }).click();
    await expect(page.getByTestId('delivery')).toHaveValue('2026-04-15');
    await page.getByTestId('check-in').fill('2026-03-28');
    await page.getByTestId('check-out').fill('2026-03-30');
    await expect(page.getByTestId('nights')).toHaveText('2 nights');
  });

  test('tabs and accordions show one thing at a time', async ({ page, visit }) => {
    await visit('accordions-and-tabs');
    await page.getByRole('tab', { name: 'Description' }).press('ArrowRight');
    await expect(page.getByTestId('panel-size')).toBeVisible();
    await expect(page.getByTestId('panel-description')).toBeHidden();
    await page.getByText('Can I return an item?').click();
    await page.getByText('Do you wrap gifts?').click();
    await expect(page.getByTestId('faq-returns-answer')).toBeHidden();
    await expect(page.getByTestId('faq-gifts-answer')).toBeVisible();
  });
});

test.describe('forms', () => {
  test('validation messages come and go', async ({ page, visit }) => {
    await visit('validation');
    await page.getByTestId('submit-custom').click();
    await expect(page.getByTestId('username-error')).toHaveText('Enter a username.');
    await expect(page.getByTestId('username')).toBeFocused();
    await page.getByTestId('username').fill('ada99');
    await expect(page.getByTestId('username-error')).toBeEmpty();
    await page.getByTestId('age').fill('17');
    await expect(page.getByTestId('age-error')).toHaveText('You must be at least 18.');
    await page.getByTestId('age').fill('18');
    await page.getByTestId('secret').fill('longenough1');
    await page.getByTestId('repeat').fill('longenough1');
    await page.getByTestId('terms').check();
    await page.getByTestId('submit-custom').click();
    await expect(page.getByTestId('custom-result')).toHaveText('Welcome, ada99.');
  });

  test('the wizard keeps answers and reviews them', async ({ page, visit }) => {
    await visit('wizard');
    await page.getByLabel('Business').check();
    await page.getByTestId('next').click();
    await page.getByTestId('name').fill('Ada');
    await page.getByTestId('next').click();
    await expect(page.getByTestId('wizard-error')).toHaveText('Company is required.');
    await page.getByTestId('company').fill('Engines Ltd');
    await page.getByTestId('next').click();
    await page.getByTestId('back').click();
    await expect(page.getByTestId('name')).toHaveValue('Ada');
    await page.getByTestId('next').click();
    await page.getByTestId('street').fill('1 Road');
    await page.getByTestId('city').fill('London');
    await page.getByTestId('city').press('Enter');
    await expect(page.getByTestId('review-company')).toHaveText('Engines Ltd');
    await page.getByTestId('finish').click();
    await expect(page.getByTestId('wizard-result')).toHaveText('Thank you, Ada. Your Business plan is ready.');
  });

  test('expense rows add up', async ({ page, visit }) => {
    await visit('dynamic-form');
    await expect(page.getByTestId('remove-row')).toBeDisabled();
    await page.getByTestId('add-row').click();
    await page.getByTestId('item').nth(0).fill('Train');
    await page.getByTestId('amount').nth(0).fill('10.50');
    await page.getByTestId('item').nth(1).fill('Lunch');
    await page.getByTestId('amount').nth(1).fill('9.25');
    await expect(page.getByTestId('total')).toHaveText('$19.75');
    await page.getByTestId('remove-row').nth(0).click();
    await page.getByTestId('submit').click();
    expect(JSON.parse((await page.getByTestId('sent').textContent())!)).toEqual([{ item: 'Lunch', amount: 9.25 }]);
  });

  test('files upload and download', async ({ page, visit }) => {
    await visit('file-upload');
    await page.getByTestId('file-input').setInputFiles([{ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }, { name: 'b.txt', mimeType: 'text/plain', buffer: Buffer.from('b') }]);
    await page.getByRole('button', { name: 'Remove b.txt' }).click();
    await page.getByTestId('upload').click();
    await expect(page.getByTestId('uploaded').locator('tbody tr')).toHaveCount(1);
    await expect(page.getByTestId('uploaded')).toContainText('2cf24dba');
    await page.getByTestId('file-input').setInputFiles({ name: 'big.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(1024 * 1024 + 1) });
    await page.getByTestId('upload').click();
    await expect(page.getByTestId('upload-error')).toHaveText('Each file can be at most 1 MB.');

    await visit('file-download');
    await page.getByTestId('content').fill('My own words');
    const [saved] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-text').click()]);
    expect(saved.suggestedFilename()).toBe('from-browser.txt');
    expect(await readFile(await saved.path(), 'utf8')).toBe('My own words');
    const [report] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-csv').click()]);
    expect(report.suggestedFilename()).toBe('report.csv');
  });

  test('the editor formats and publishes', async ({ page, visit }) => {
    await visit('rich-text-editor');
    await page.getByTestId('editor').fill('Bold words');
    await page.getByTestId('editor').press('ControlOrMeta+a');
    await page.getByTestId('bold').click();
    await expect(page.getByTestId('html')).toHaveText(/<b>Bold words<\/b>/);
    await page.getByTestId('publish').click();
    await expect(page.getByTestId('published-body')).toHaveText('Bold words');
  });
});

test.describe('sign-in', () => {
  const signIn = async (page: import('@playwright/test').Page, username: string, password = 'Practice123!') => {
    await page.getByTestId('username').fill(username);
    await page.getByTestId('password').fill(password);
    await page.getByTestId('sign-in').click();
  };

  test('a user signs in, is kept out of admin and signs out', async ({ page, visit }) => {
    await visit('login');
    await page.getByTestId('sign-in').click();
    await expect(page.getByTestId('username-error')).toHaveText('Enter your username.');
    await signIn(page, 'standard', 'wrong');
    await expect(page.getByTestId('login-error')).toHaveText('The username or password is incorrect.');
    await signIn(page, 'locked');
    await expect(page.getByTestId('login-error')).toContainText('locked');
    await signIn(page, 'standard');
    await expect(page.getByTestId('user-name')).toHaveText('Sam Standard');
    await page.getByTestId('open-admin').click();
    await expect(page.getByTestId('admin-result')).toContainText('This needs the role admin');
    await page.getByTestId('sign-out').click();
    await expect(page).toHaveURL(/login/);
    await visit('account');
    await expect(page.getByTestId('signed-out')).toBeVisible();
  });

  test('a one-time code finishes signing in', async ({ page, visit }) => {
    await visit('login');
    await signIn(page, 'twofactor');
    await page.getByTestId('code').fill(totp('JBSWY3DPEHPK3PXP'));
    await page.getByTestId('verify-code').click();
    await expect(page.getByTestId('user-name')).toHaveText('Toni Twofactor');
  });

  test('a new user registers, verifies, then resets the password', async ({ page, visit }) => {
    await visit('register');
    await page.getByTestId('name').fill('Grace');
    await page.getByTestId('username').fill('standard');
    await page.getByTestId('email').fill('grace@example.com');
    await page.getByTestId('password').fill('Compiler1');
    await page.getByTestId('create-account').click();
    await expect(page.getByTestId('username-error')).toHaveText('This username is taken.');
    await page.getByTestId('username').fill('grace');
    await page.getByTestId('create-account').click();
    await expect(page.getByTestId('register-result')).toContainText('grace@example.com');

    await page.getByTestId('open-inbox').click();
    await page.getByRole('button', { name: 'Verify your email' }).click();
    await page.getByTestId('mail-link').click();
    await expect(page.getByTestId('verify-result')).toHaveText('Thank you, Grace. You can sign in now.');

    await visit('forgot-password');
    await page.getByTestId('email').fill('grace@example.com');
    await page.getByTestId('send-link').click();
    await expect(page.getByTestId('forgot-result')).toContainText('on its way');
    await visit('inbox');
    await page.getByRole('button', { name: 'Reset your password' }).click();
    await page.getByTestId('mail-link').click();
    await expect(page).toHaveURL(/reset-password/);
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
    await page.getByTestId('password').fill('Compiler2');
    await page.getByTestId('save-password').click();
    await expect(page.getByTestId('reset-result')).toHaveText('Your password has been changed.');
    await visit('login');
    await signIn(page, 'grace', 'Compiler1');
    await expect(page.getByTestId('login-error')).toBeVisible();
    await signIn(page, 'grace', 'Compiler2');
    await expect(page.getByTestId('user-name')).toHaveText('Grace');
  });
});

test.describe('data', () => {
  test('tables sort as numbers', async ({ page, visit }) => {
    await visit('tables');
    await page.getByTestId('sort-price').click();
    await expect(page.getByTestId('stock-table').locator('tbody tr td:first-child')).toHaveText(['Ceramic Mug', 'Trail Bottle', 'Fountain Pen', 'Desk Lamp', 'Rain Jacket']);
    await page.getByTestId('sort-price').click();
    await expect(page.getByTestId('stock-table').locator('tbody tr').first()).toContainText('Rain Jacket');
  });

  test('the grid pages, searches, edits and deletes', async ({ page, visit }) => {
    await visit('data-grid');
    await expect(page.getByTestId('page-label')).toHaveText('Page 1 of 10');
    await page.getByTestId('next').click();
    await expect(page.getByTestId('page-label')).toHaveText('Page 2 of 10');
    await page.getByTestId('grid-search').fill('amara.abara1@');
    await expect(page.getByTestId('grid-status')).toHaveText('1 employee');
    await page.getByRole('button', { name: 'Edit Amara Abara' }).click();
    await page.getByTestId('edit-role').fill('Director');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('grid-row')).toContainText('Director');
    await page.getByTestId('select-all').check();
    await expect(page.getByTestId('selected-count')).toHaveText('1 selected');
    await page.getByRole('button', { name: 'Delete Amara Abara' }).click();
    await page.getByTestId('confirm-delete').click();
    await expect(page.getByTestId('grid-status')).toHaveText('No employees match.');
    await page.getByTestId('grid-search').fill('');
    await expect(page.getByTestId('grid-status')).toHaveText('99 employees');
  });

  test('long lists load and recycle rows', async ({ page, visit }) => {
    await visit('infinite-scroll');
    for (let loaded = 20; loaded <= 100; loaded += 20) {
      await expect(page.getByTestId('loaded')).toHaveText(`${loaded} of 100 loaded`);
      await page.getByTestId('feed').evaluate((feed) => feed.scrollTo(0, feed.scrollHeight));
    }
    await expect(page.getByTestId('feed-end')).toHaveText('That’s everyone.');
    await page.getByTestId('virtual').evaluate((list) => list.scrollTo(0, 7499 * 48));
    await expect(page.getByText('Row 7,500', { exact: true })).toBeVisible();
    expect(await page.getByTestId('virtual-row').count()).toBeLessThan(20);
  });

  test('the tree opens and selects', async ({ page, visit }) => {
    await visit('tree-view');
    await page.getByTestId('node-Documents').press('ArrowRight');
    await page.getByRole('checkbox', { name: 'Work' }).check();
    await expect(page.getByTestId('tree-result')).toHaveText('report.pdf, budget.xlsx');
    await expect(page.getByRole('checkbox', { name: 'Documents' })).toHaveJSProperty('indeterminate', true);
  });

  test('both charts can be clicked', async ({ page, visit }) => {
    await visit('charts');
    await page.getByTestId('bar-Thu').click();
    await expect(page.getByTestId('chart-result')).toHaveText('Thu: 22 orders');
    await page.getByTestId('canvas-chart').click({ position: { x: 30, y: 130 } });
    await expect(page.getByTestId('chart-result')).toHaveText('Mon: 12 orders');
  });
});

test.describe('waiting', () => {
  test('things appear, vanish and return', async ({ page, visit }) => {
    await visit('dynamic-loading');
    await page.getByTestId('show-hidden').click();
    await page.getByTestId('add-new').click();
    await page.getByTestId('toggle-checkbox').click();
    await expect(page.getByTestId('hidden-message')).toBeVisible();
    await expect(page.getByTestId('new-message')).toBeVisible();
    await expect(page.getByTestId('removable')).toHaveCount(0);
    await page.getByTestId('toggle-checkbox').click();
    await expect(page.getByTestId('removable')).toBeVisible();
  });

  test('requests can be slow, retried, cancelled, offline or mocked', async ({ page, context, visit }) => {
    await visit('network-requests');
    const result = page.getByTestId('request-result');
    await page.getByTestId('retries').click();
    await expect(result).toHaveText('Worked on attempt 3.');
    await page.getByTestId('long').click();
    await page.getByTestId('cancel').click();
    await expect(result).toHaveText('Cancelled.');
    await page.getByTestId('fails').click();
    await expect(result).toHaveText('Error 500: This call was unlucky.');
    await page.route('**/api/delay/3000', (route) => route.fulfill({ json: { delayedMs: 1 } }));
    await page.getByTestId('slow').click();
    await expect(result).toHaveText('Loaded after 1 ms.');
    await page.getByTestId('start-job').click();
    await expect(page.getByTestId('job-status')).toHaveText('Report ready');
    await context.setOffline(true);
    await page.getByTestId('fails').click();
    await expect(result).toHaveText('You seem to be offline.');
  });

  test('a fake clock ends the countdown', async ({ page, visit }) => {
    await page.clock.install();
    await visit('progress');
    await page.getByTestId('countdown-start').click();
    await page.clock.runFor(30_000);
    await expect(page.getByTestId('countdown')).toHaveText('00:30');
    await page.clock.runFor(31_000);
    await expect(page.getByTestId('countdown-result')).toHaveText('The offer has ended.');
  });

  test('a list grows to eight entries without repeats', async ({ page, visit }) => {
    await visit('changing-content');
    await page.getByTestId('log-start').click();
    await expect(page.getByTestId('log-entry')).toHaveText(Array.from({ length: 8 }, (_, i) => `Entry ${i + 1}`));
    await expect(page.getByTestId('log-start')).toBeEnabled();
  });

  test('changing elements can still be used', async ({ page, visit }) => {
    await visit('changing-content');
    await page.getByTestId('pick-Bread').click();
    await expect(page.getByTestId('redrawn-result')).toHaveText('You picked Bread.');
    await page.getByTestId('move-start').click();
    await page.getByTestId('mover').click({ force: true });
    await expect(page.getByTestId('mover-result')).toHaveText(/Caught/);
    await page.getByTestId('price-start').click();
    await expect(page.getByTestId('price')).toHaveText('100');
  });

  test('sockets and events reach the page', async ({ page, visit }) => {
    await visit('live-updates');
    await page.getByTestId('connect').click();
    await expect(page.getByTestId('socket-status')).toHaveText('Connected');
    await page.getByTestId('chat-text').fill('ping');
    await page.getByTestId('send').click();
    await expect(page.getByTestId('message').last()).toHaveText('Server: pong');
    await page.getByTestId('chat-text').fill('close');
    await page.getByTestId('send').click();
    await expect(page.getByTestId('socket-status')).toHaveText('Disconnected (code 4000)');
    await page.getByTestId('listen').click();
    await expect(page.getByTestId('listen-status')).toHaveText('Finished.');
    await expect(page.getByTestId('tick')).toHaveCount(5);
  });
});

test.describe('dialogs and windows', () => {
  test('browser dialogs report the answer', async ({ page, visit }) => {
    await visit('js-dialogs');
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByTestId('confirm').click();
    await expect(page.getByTestId('dialog-result')).toHaveText('You chose Cancel.');
    page.once('dialog', (dialog) => dialog.accept('Ada'));
    await page.getByTestId('prompt').click();
    await expect(page.getByTestId('dialog-result')).toHaveText('Hello, Ada.');
    await page.getByTestId('draft').pressSequentially('Hi');
    let kind = '';
    page.once('dialog', (dialog) => { kind = dialog.type(); return dialog.dismiss(); });
    await page.getByTestId('leave').click({ noWaitAfter: true });
    await expect.poll(() => kind).toBe('beforeunload');
    await expect(page).toHaveURL(/js-dialogs/);
  });

  test('modals return focus and answers', async ({ page, visit }) => {
    await visit('modals');
    await page.getByTestId('open-modal').click();
    await page.getByLabel('Nickname').fill('Ace');
    await page.getByTestId('modal-save').click();
    await expect(page.getByTestId('modal-result')).toHaveText('Hello, Ace.');
    await expect(page.getByTestId('open-modal')).toBeFocused();
    await page.getByTestId('open-modal').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('modal-result')).toHaveText('You closed the dialog.');
    await page.getByTestId('open-outer').click();
    await page.getByTestId('open-inner').click();
    await page.getByTestId('close-inner').click();
    await expect(page.getByTestId('outer')).toBeVisible();
    await page.getByTestId('close-outer').click();
    await page.getByTestId('toast-success').click();
    await expect(page.getByTestId('toast')).toBeVisible();
    await expect(page.getByTestId('toast')).toHaveCount(0);
  });

  test('windows and frames talk to the page', async ({ page, context, visit }) => {
    await visit('windows-and-tabs');
    const [child] = await Promise.all([context.waitForEvent('page'), page.getByTestId('open-window').click()]);
    await expect(child.locator('html')).toHaveAttribute('data-ready', 'true');
    await child.getByTestId('child-text').fill('Hello');
    await child.getByTestId('child-send').click();
    await expect(page.getByTestId('window-result')).toHaveText('Message from window: Hello');
    await child.close();
    await expect(page.getByTestId('window-result')).toHaveText('The window was closed.');
    const [tab] = await Promise.all([context.waitForEvent('page'), page.getByTestId('open-tab').click()]);
    await expect(tab).toHaveTitle('Child page: tab');

    await visit('iframes');
    const frame = page.frameLocator('[data-testid="simple-frame"]');
    await frame.getByLabel('Message').fill('From inside');
    await frame.getByRole('button').click();
    await expect(page.getByTestId('frame-result')).toHaveText('Message from frame: From inside');
    const inner = page.frameLocator('[data-testid="outer-frame"]').frameLocator('[data-testid="inner-frame"]');
    await inner.getByTestId('inner-button').click();
    await expect(inner.getByTestId('inner-status')).toHaveText('You reached the inner frame.');
    await page.getByTestId('load-frame').click();
    await expect(page.frameLocator('[data-testid="late-frame"]').getByTestId('child-title')).toHaveText('Child page: late');
  });

  test('menus and tips open on demand', async ({ page, visit }) => {
    await visit('menus-and-tooltips');
    await page.getByTestId('menu-clothes').hover();
    await page.getByTestId('menu-shoes').hover();
    await page.getByTestId('menu-running').click();
    await expect(page.getByTestId('menu-result')).toHaveText('You chose Running shoes.');
    await page.getByTestId('file').click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await expect(page.getByTestId('context-result')).toHaveText('You chose Rename.');
    await expect(page.getByTestId('tip-text')).toBeHidden();
    await page.getByTestId('tip-button').hover();
    await expect(page.getByTestId('tip-text')).toBeVisible();
  });

  test('pop-ups can be dismissed and remembered', async ({ page, visit }) => {
    await visit('popups?offer=always');
    // The offer opens within two seconds and covers the cookie notice, so it has to go first.
    await page.getByTestId('close-offer').click();
    await page.getByTestId('accept-cookies').click();
    await page.getByTestId('main-action').click();
    await expect(page.getByTestId('main-result')).toHaveText('Nothing stood in your way.');
    await visit('popups?offer=never');
    await expect(page.getByTestId('cookie-choice')).toHaveText('accepted');
    await expect(page.getByTestId('cookie-notice')).toBeHidden();
  });
});

test.describe('mouse and keyboard', () => {
  test('dragging loads, reorders, moves and resizes', async ({ page, visit }) => {
    await visit('drag-and-drop');
    await page.getByTestId('parcel').dragTo(page.getByTestId('van'));
    await expect(page.getByTestId('drop-result')).toHaveText('Loaded');
    const items = page.getByTestId('sortable').locator('li');
    await items.filter({ hasText: 'Cherry' }).dragTo(items.first(), { targetPosition: { x: 10, y: 3 }, steps: 8 });
    await expect(page.getByTestId('order-result')).toHaveText('Cherry, Apple, Banana, Date');
    await items.filter({ hasText: 'Date' }).press('Alt+ArrowUp');
    await expect(page.getByTestId('order-result')).toHaveText('Cherry, Apple, Date, Banana');
    const drag = async (id: string, dx: number, dy: number) => {
      await page.getByTestId(id).scrollIntoViewIfNeeded();
      const box = (await page.getByTestId(id).boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 5 });
      await page.mouse.up();
    };
    await drag('movable', 100, 50);
    await expect(page.getByTestId('position')).toHaveText('100, 50');
    const before = (await page.getByTestId('size').textContent())!.split(' × ').map(Number);
    await drag('corner', 40, 20);
    await expect(page.getByTestId('size')).toHaveText(`${before[0]! + 40} × ${before[1]! + 20}`);
  });

  test('keys, shortcuts and codes', async ({ page, visit }) => {
    await visit('keyboard');
    await page.getByTestId('key-input').press('Shift+F2');
    await expect(page.getByTestId('last-key')).toHaveText('Shift+F2');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('shortcut-result')).toHaveText('Saved.');
    await page.getByTestId('otp-1').click();
    await page.keyboard.type('246810');
    await expect(page.getByTestId('otp-result')).toHaveText('The code is right.');
    await page.getByTestId('trap-start').click();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByTestId('trap-2')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('trap-1')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('trap-start')).toBeFocused();
  });

  test('drawing, hovering and scrolling', async ({ page, visit }) => {
    await visit('mouse-and-drawing');
    const pad = (await page.getByTestId('pad').boundingBox())!;
    await page.mouse.move(pad.x + 20, pad.y + 20);
    await page.mouse.down();
    await page.mouse.move(pad.x + 120, pad.y + 80, { steps: 10 });
    await page.mouse.up();
    await expect(page.getByTestId('points')).toHaveText('10 points');
    await page.getByTestId('hover-card').hover();
    await page.getByTestId('hover-button').click();
    await expect(page.getByTestId('hover-result')).toHaveText('You found it.');
    await page.getByTestId('zoom-box').hover();
    await page.mouse.wheel(0, -100);
    await expect(page.getByTestId('zoom')).toHaveText('110%');

    await visit('scrolling');
    await page.getByTestId('corner-button').click();
    await expect(page.getByTestId('corner-result')).toHaveText('You found the corner.');
    await page.getByTestId('terms-text').evaluate((terms) => terms.scrollTo(0, terms.scrollHeight));
    await page.getByTestId('agree').click();
    await expect(page.getByTestId('agree-result')).toHaveText('You agreed to nothing.');
  });
});

test.describe('tricky locators', () => {
  test('shadow roots respond', async ({ page, visit }) => {
    await visit('shadow-dom');
    await page.getByTestId('shadow-name').fill('Ada');
    await page.getByTestId('shadow-greet').click();
    await expect(page.getByTestId('shadow-result')).toHaveText('Hello, Ada.');
    await page.getByTestId('deep-button').click();
    await expect(page.getByTestId('deep-result')).toHaveText('You went two roots deep.');
    await expect(page.getByText('Closed button')).toHaveCount(0);
    await page.getByTestId('deep-button').press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('closed-result')).toHaveText('You pressed the closed button.');
  });

  test('every locator challenge has a solution', async ({ page, visit }) => {
    await visit('locator-challenges');
    expect(await page.locator('[data-solves], [data-random-id]').count()).toBe(0);
    await page.getByRole('listitem').filter({ hasText: 'Coffee' }).getByRole('button').click();
    await expect(page.getByTestId('score')).toHaveText('0 of 8 solved');
    await page.getByRole('button', { name: 'Start engine' }).click();
    await page.getByRole('listitem').filter({ hasText: 'Tea' }).getByRole('button').click();
    await page.getByRole('button', { name: 'My Button' }).click();
    await page.locator('.btn-primary').click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Order number 42' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('row', { name: '10:00' }).getByRole('cell').nth(1).getByRole('button').click();
    await expect(page.getByTestId('score')).toHaveText('8 of 8 solved');
  });

  test('hidden buttons hide in different ways', async ({ page, visit }) => {
    await visit('hidden-elements');
    await page.getByTestId('toggle-hidden').click();
    await expect(page.getByTestId('way-removed')).toHaveCount(0);
    for (const way of ['display', 'visibility', 'zero']) await expect(page.getByTestId(`way-${way}`)).toBeHidden();
    await expect(page.getByTestId('way-offscreen')).not.toBeInViewport();
    await page.getByTestId('toggle-hidden').click();
    await expect(page.getByTestId('hideable').getByRole('button')).toHaveCount(7);
    await expect(page.getByTestId('way-removed')).toBeVisible();
  });
});

test.describe('browser features', () => {
  test('values survive a reload in each kind of storage', async ({ page, visit }) => {
    await visit('storage');
    for (const place of ['cookie', 'local', 'session', 'database']) {
      await page.getByTestId('value').fill(`in ${place}`);
      await page.getByTestId('place').selectOption(place);
      await page.getByTestId('save').click();
      await expect(page.getByTestId(`stored-${place}`)).toHaveText(`in ${place}`);
    }
    await page.reload();
    await expect(page.getByTestId('stored-database')).toHaveText('in database');
    await expect(page.getByTestId('stored-session')).toHaveText('in session');
    await page.getByTestId('clear').click();
    await expect(page.getByTestId('stored-local')).toHaveText('Empty');
    await page.getByTestId('set-httponly').click();
    await expect(page.getByTestId('httponly-result')).toHaveText('The server set it.');
    await page.getByTestId('check-httponly').click();
    await expect(page.getByTestId('httponly-result')).toHaveText('Script: not found. Server: found.');
  });

  test('location, clipboard and connection', async ({ page, context, visit }) => {
    await context.grantPermissions(['geolocation', 'clipboard-read', 'clipboard-write']);
    await context.setGeolocation({ latitude: 51.5007, longitude: -0.1246 });
    await visit('permissions');
    await page.getByTestId('locate').click();
    await expect(page.getByTestId('location')).toHaveText('51.5007, -0.1246');
    await page.getByTestId('copy').click();
    await expect(page.getByTestId('clipboard-result')).toHaveText('Copied.');
    await page.getByTestId('paste').click();
    await expect(page.getByTestId('clipboard-result')).toHaveText('Clipboard: PRACTICE-2026');
    await context.setOffline(true);
    await expect(page.getByTestId('connection')).toHaveText('Offline');
  });

  test('the layout follows the window and settings', async ({ page, visit }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 700 });
    await visit('responsive-layout');
    await expect(page.getByTestId('demo-links')).toBeHidden();
    await page.getByTestId('menu-button').click();
    await expect(page.getByTestId('demo-links')).toBeVisible();
    await expect(page.getByTestId('scheme')).toHaveText('Dark');
    await expect(page.getByTestId('motion')).toHaveText('Reduced');
  });

  test('language changes direction and numbers', async ({ page, visit }) => {
    await page.clock.setFixedTime('2026-12-31T20:00:00');
    await visit('time-and-language');
    await expect(page.getByTestId('greeting')).toHaveText('Happy New Year’s Eve!');
    await page.getByTestId('language').selectOption('de');
    await expect(page.getByTestId('number')).toHaveText('1.234,5');
    await page.getByTestId('language').selectOption('ar');
    await expect(page.getByTestId('translated')).toHaveAttribute('dir', 'rtl');
  });

  test('views follow the address', async ({ page, visit }) => {
    await visit('single-page-app');
    await page.getByTestId('view-team').click();
    await expect(page.getByTestId('team-member')).toHaveCount(3);
    await page.getByTestId('view-contact').click();
    await page.goBack();
    await expect(page.getByTestId('view').getByRole('heading')).toHaveText('Team');
    await visit('single-page-app?view=contact');
    await expect(page).toHaveTitle(/^Contact/);
  });

  test('errors reach the console', async ({ page, visit }) => {
    await visit('page-errors');
    const [error] = await Promise.all([page.waitForEvent('pageerror'), page.getByTestId('throw').click()]);
    expect(error.message).toBe('Practice error: the button broke');
    await page.getByTestId('missing').click();
    await expect(page.getByTestId('trouble-result')).toHaveText('The server answered 404.');
  });
});

test.describe('quality checks', () => {
  test('the bad form has faults a scanner finds', async ({ page, visit }) => {
    await visit('accessibility');
    const { default: AxeBuilder } = await import('@axe-core/playwright');
    const { violations } = await new AxeBuilder({ page }).include('[data-testid="bad-form"]').analyze();
    expect(violations.map(({ id }) => id)).toEqual(expect.arrayContaining(['image-alt', 'select-name', 'color-contrast', 'link-name', 'aria-hidden-focus']));
  });

  test('planted bugs are there, and gone in the fixed version', async ({ page, visit }) => {
    await visit('bug-hunt');
    const price = async (age: number, count: number, promo = '') => {
      await page.getByTestId('age').fill(String(age));
      await page.getByTestId('count').fill(String(count));
      await page.getByTestId('promo').fill(promo);
      await page.getByTestId('calculate').click();
      return page.getByTestId('total').textContent();
    };
    const all = async () => [await price(13, 1), await price(30, 10), await price(30, 0), await price(30, 1, 'welcome'), await price(65, 11)];
    expect(await all()).toEqual(['$10', '$200', '$0', '$20', '$148.5']);
    await page.getByTestId('fixed').check();
    expect(await all()).toEqual(['$20.00', '$180.00', 'Order 1 to 50 tickets.', '$15.00', '$148.50']);
  });

  test('visual versions and performance buttons work', async ({ page, visit }) => {
    await visit('visual-changes?version=text');
    await expect(page.getByTestId('product-card').getByRole('heading')).toHaveText('Trail Bottie');
    await visit('performance');
    await page.getByTestId('add-many').click();
    await expect(page.getByTestId('many-item')).toHaveCount(5000);
    await page.getByTestId('shift').click();
    await expect(page.getByTestId('banner')).toBeVisible();
  });
});

test.describe('apps', () => {
  for (const [slug, control] of [['bank', 'transfer'], ['hotel', 'search'], ['shop', 'cart-count']] as const) {
    test(`${slug} says it is ready only when its data has arrived`, async ({ page, visit }) => {
      // A slow connection: replies take longer than the scripts need to load.
      let finished = 0;
      let started = 0;
      await page.route('**/api/**', async (route) => { started++; await new Promise((resolve) => setTimeout(resolve, 700)); await route.continue(); });
      page.on('requestfinished', (request) => { if (request.url().includes('/api/')) finished++; });
      await visit(slug);
      expect(started).toBeGreaterThan(0);
      expect(finished).toBe(started);
      await expect(page.getByTestId(control)).toBeVisible();
    });
  }

  test('a to-do added before the list arrives is kept', async ({ page, sandbox }) => {
    await page.route('**/api/todos?limit=100', async (route) => { const response = await route.fetch(); await new Promise((resolve) => setTimeout(resolve, 1500)); await route.fulfill({ response }); });
    await page.goto(`/practice/todo-list?sandbox=${sandbox}`);
    await page.getByTestId('new-title').fill('Early bird');
    await page.getByTestId('add').click();
    await expect(page.getByTestId('todo')).toHaveCount(6);
    await expect(page.getByText('Early bird')).toBeVisible();
  });

  test('an order goes through after a declined card', async ({ page, visit }) => {
    await visit('shop');
    await page.getByTestId('shop-search').fill('mug');
    await expect(page.getByTestId('product')).toHaveCount(1);
    await page.getByRole('button', { name: 'Add to cart: Ceramic Mug' }).click();
    await page.getByTestId('cart-quantity').fill('2');
    await page.getByTestId('cart-quantity').blur();
    await page.getByTestId('coupon').fill('FREESHIP');
    await page.getByTestId('apply-coupon').click();
    await expect(page.getByTestId('total')).toHaveText('$30.78');
    await page.getByTestId('checkout').click();
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('name-error')).toHaveText('Required.');
    await expect(page.getByTestId('card-number-error')).toHaveText('Use one of the practice card numbers.');
    for (const [field, value] of Object.entries({ name: 'Ada', email: 'ada@example.com', address: '1 Road', city: 'Lima', postcode: '15001', country: 'Peru', 'card-expiry': '12/40', 'card-cvc': '123', 'card-number': '4000 0000 0000 0002' })) await page.getByTestId(field).fill(value);
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('order-error')).toContainText('declined');
    await page.getByTestId('card-number').fill('4242 4242 4242 4242');
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('order-total')).toHaveText('$30.78');
    await expect(page.getByTestId('cart-count')).toHaveText('0');
    await expect(page.getByTestId('product-stock')).toHaveText('198 in stock');
  });

  test('money moves between accounts', async ({ page, visit }) => {
    await visit('bank');
    await page.getByTestId('transfer').click();
    await expect(page.getByTestId('amount-error')).toHaveText('Enter an amount.');
    await page.getByTestId('amount').fill('99999');
    await page.getByTestId('transfer').click();
    await expect(page.getByTestId('transfer-error')).toContainText('does not have enough money');
    await page.getByTestId('amount').fill('100.25');
    await page.getByTestId('transfer').click();
    await expect(page.getByTestId('balance-CHK-1001')).toHaveText('$2,399.75');
    await expect(page.getByTestId('balance-SAV-2001')).toHaveText('$10,100.25');
    await expect(page.getByTestId('transaction').first()).toContainText('-$100.25');
  });

  test('the latest transaction filter wins when replies arrive out of order', async ({ page, visit }) => {
    let releaseFirst!: () => void;
    let markFirstStarted!: () => void;
    const firstStarted = new Promise<void>((resolve) => { markFirstStarted = resolve; });
    const holdFirst = new Promise<void>((resolve) => { releaseFirst = resolve; });
    const firstFilter = /\/api\/accounts\/CHK-1001\/transactions\?from=2026-01-03$/;
    await page.route(firstFilter, async (route) => {
      markFirstStarted();
      await holdFirst;
      await route.continue();
    });

    await visit('bank');
    const staleResponse = page.waitForResponse((response) => firstFilter.test(new URL(response.url()).pathname + new URL(response.url()).search));
    await page.getByTestId('since').fill('2026-01-03');
    await firstStarted;
    await page.getByTestId('until').fill('2026-01-03');
    await expect(page.getByTestId('transaction')).toHaveCount(1);

    releaseFirst();
    await staleResponse;
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.getByTestId('transaction')).toHaveCount(1);
  });

  test('a room is booked, then cancelled', async ({ page, visit }) => {
    await visit('hotel');
    await page.getByTestId('check-in').fill('2030-06-10');
    await page.getByTestId('check-out').fill('2030-06-12');
    await page.getByTestId('search').click();
    await expect(page.getByTestId('room').filter({ hasText: 'Harbour Double' })).toContainText('Taken');
    await page.getByRole('button', { name: 'Choose Garden Single' }).click();
    await page.getByTestId('guest').fill('Ada');
    await page.getByTestId('email').fill('ada@example.com');
    await page.getByTestId('guests').fill('2');
    await page.getByTestId('book').click();
    await expect(page.getByTestId('guests-error')).toHaveText('This room sleeps 1.');
    await page.getByTestId('guests').fill('1');
    await page.getByTestId('book').click();
    await expect(page.getByTestId('booking-result')).toHaveText('Booked for Ada. The total is $160.00.');
    await page.getByRole('button', { name: 'Cancel booking for Ada', exact: true }).click();
    await expect(page.getByTestId('booking')).toHaveCount(1);
  });

  test('to-dos are saved and move across the board', async ({ page, visit }) => {
    await visit('todo-list');
    await page.getByTestId('new-title').fill('Ship it');
    await page.getByTestId('add').click();
    await page.getByTestId('todo-title').filter({ hasText: 'Ship it' }).dblclick();
    await page.getByTestId('rename').fill('Ship it today');
    await page.getByTestId('rename').press('Enter');
    await expect(page.getByTestId('left')).toHaveText('5 items left');
    await page.getByRole('checkbox', { name: 'Finish Ship it today' }).check();
    await expect(page.getByTestId('left')).toHaveText('4 items left');
    await page.getByTestId('filter-done').click();
    await expect(page.getByTestId('todo')).toHaveCount(2);

    await visit('task-board');
    await expect(page.getByTestId('count-done')).toHaveText('2');
    await page.getByTestId('task').filter({ hasText: 'Ship it today' }).dragTo(page.getByTestId('column-doing'));
    await expect(page.getByTestId('board-status')).toHaveText('Moved “Ship it today” to Doing.');
    await page.reload();
    await expect(page.getByTestId('column-doing')).toContainText('Ship it today');
    await page.getByRole('button', { name: 'Move Ship it today to Done' }).click();
    await expect(page.getByTestId('count-done')).toHaveText('2');
  });
});
