// lesson:component
export class ShopPage {
  get cartCount() { return cy.getByTestId('cart-count'); }
  get total() { return cy.getByTestId('total'); }

  open() {
    cy.visit('/practice/shop');
  }

  product(name) {
    return new ProductCard(name);
  }
}

/** One product in the list. Every search starts from its own card. */
export class ProductCard {
  constructor(name) {
    this.name = name;
  }

  addToCart() {
    cy.contains('[data-testid="product"]', this.name).find('[data-testid="add-to-cart"]').click();
  }
}
// end:component
