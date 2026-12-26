// lesson:page-object
import type { Locator, Page } from '@playwright/test';

export class LoginPage {
  readonly error: Locator;
  private readonly username: Locator;
  private readonly password: Locator;
  private readonly signInButton: Locator;

  constructor(private readonly page: Page) {
    this.error = page.getByTestId('login-error');
    this.username = page.getByTestId('username');
    this.password = page.getByTestId('password');
    this.signInButton = page.getByTestId('sign-in');
  }

  async open() {
    await this.page.goto('/practice/login');
  }

  async signIn(username: string, password: string) {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.signInButton.click();
  }
}
// end:page-object
