it('finds one row among many', () => {
  cy.visit('/practice/todo-list');
  cy.getByTestId('todo').should('have.length', 5);

  // lesson:locators
  // By test id: made for tests, so a new design doesn't break it.
  cy.get('[data-testid="new-title"]').type('Learn locators');

  // By text: what a person reads on the button.
  cy.contains('button', /^Add$/).click();

  // One row among many: find the row by its text, then look inside it.
  cy.contains('[data-testid="todo"]', 'Choose reliable locators')
    .find('[data-testid="delete-todo"]')
    .click();
  // end:locators

  cy.contains('[data-testid="todo"]', 'Choose reliable locators').should('not.exist');
  cy.getByTestId('todo').should('have.length', 5);
});
