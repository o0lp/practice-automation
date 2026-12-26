import { ShopPage } from '../pages/shop-page';

// lesson:setup-data
it('adds tax and shipping to the total', () => {
  // The API fills the cart, so this test is only about the total.
  cy.api('POST', '/api/cart/items', { productId: 11, quantity: 2 }).its('status').should('eq', 201);

  const shop = new ShopPage();
  shop.open();

  // 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
  shop.total.should('have.text', '$38.28');
});
// end:setup-data
