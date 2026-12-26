// lesson:api-test
it('reads back a new to-do', () => {
  cy.api('POST', '/api/todos', { title: 'Learn API testing' }).then((created) => {
    expect(created.status).to.eq(201);

    cy.api('GET', created.headers.location).its('body.title').should('eq', 'Learn API testing');
  });
});

it('refuses a to-do without a title', () => {
  cy.api('POST', '/api/todos', { title: '' }).then((response) => {
    expect(response.status).to.eq(422);
    expect(response.body.errors[0].field).to.eq('title');
  });
});
// end:api-test
