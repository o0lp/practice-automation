// lesson:page-object-test
import { expect, test } from '../practice-test';
import { LoginPage } from '../pages/login-page';

test('a customer can sign in', { tag: '@smoke' }, async ({ page }) => {
  const login = new LoginPage(page);
  await login.open();
  await login.signIn('standard', 'Practice123!');

  await expect(page.getByTestId('user-name')).toHaveText('Sam Standard');
});

for (const [username, password, message] of [
  ['standard', 'wrong', 'The username or password is incorrect.'],
  ['locked', 'Practice123!', 'This account is locked. Contact support.'],
] as const) {
  test(`${username} with the password ${password} is refused`, async ({ page }) => {
    const login = new LoginPage(page);
    await login.open();
    await login.signIn(username, password);

    await expect(login.error).toHaveText(message);
  });
}
// end:page-object-test
