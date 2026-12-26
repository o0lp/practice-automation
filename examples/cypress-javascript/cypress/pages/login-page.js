// lesson:page-object
export class LoginPage {
  get error() { return cy.getByTestId('login-error'); }

  open() {
    cy.visit('/practice/login');
  }

  signIn(username, password) {
    cy.getByTestId('username').type(username);
    cy.getByTestId('password').type(password);
    cy.getByTestId('sign-in').click();
  }
}
// end:page-object
