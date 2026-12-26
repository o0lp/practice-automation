// lesson:component
import type { Locator, Page } from '@playwright/test';

export class ShopPage {
  readonly cartCount: Locator;
  readonly total: Locator;

  constructor(private readonly page: Page) {
    this.cartCount = page.getByTestId('cart-count');
    this.total = page.getByTestId('total');
  }

  async open() {
    await this.page.goto('/practice/shop');
  }

  product(name: string) {
    return new ProductCard(this.page.getByTestId('product').filter({ has: this.page.getByRole('heading', { name }) }));
  }
}

/** One product in the list. Every locator starts from its own card. */
export class ProductCard {
  constructor(private readonly card: Locator) {}

  async addToCart() {
    await this.card.getByTestId('add-to-cart').click();
  }
}
// end:component
