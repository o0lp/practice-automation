// lesson:coverage
// One quick check of every page. New pages join by themselves.
it('opens every page', () => {
  // The page-errors page throws on purpose, and Cypress would stop there.
  Cypress.on('uncaught:exception', () => false);

  cy.request('/catalog.json').its('body.pages').each(({ path, title }) => {
    cy.visit(path);
    cy.getByTestId('page-title').should('have.text', title);
  });
});
// end:coverage
