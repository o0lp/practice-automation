// lesson:base
let sandbox;

// Gives every test its own data.
beforeEach(() => {
  sandbox = `test-${crypto.randomUUID()}`;
  cy.setCookie('sandbox', sandbox);
});

Cypress.Commands.add('getByTestId', (id) => cy.get(`[data-testid="${id}"]`));

Cypress.Commands.add('api', (method, url, body) =>
  cy.request({ method, url, body, headers: { 'X-Sandbox-Id': sandbox }, failOnStatusCode: false }));
// end:base
