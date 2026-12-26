it('waits for what the user waits for', () => {
  cy.visit('/practice/dynamic-loading');

  // lesson:waits
  cy.getByTestId('add-new').click();

  // Checks again and again until it is true, for up to 4 seconds.
  cy.getByTestId('new-message').should('be.visible');

  // Something slower than usual gets its own limit.
  cy.getByTestId('random-start').click();
  cy.get('[data-testid="random-result"]', { timeout: 10_000 }).should('have.text', 'Done.');
  // end:waits
});
