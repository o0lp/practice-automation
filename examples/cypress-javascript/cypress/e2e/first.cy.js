// lesson:first-test
it('shows a message when you click the button', () => {
  cy.visit('/practice/buttons');

  cy.get('[data-testid="click"]').click();

  cy.get('[data-testid="click-result"]').should('have.text', 'You clicked.');
});
// end:first-test
