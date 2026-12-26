// lesson:page-object-test
import { LoginPage } from '../pages/login-page';

describe('Login', () => {
  const login = new LoginPage();

  beforeEach(() => login.open());

  for (const [username, password, message] of [
    ['standard', 'wrong', 'The username or password is incorrect.'],
    ['locked', 'Practice123!', 'This account is locked. Contact support.'],
  ]) {
    it(`refuses ${username} with the password ${password}`, () => {
      login.signIn(username, password);

      login.error.should('have.text', message);
    });
  }
});
// end:page-object-test
