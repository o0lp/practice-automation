import { expect, test } from '../practice-test';
import { ShopPage } from '../pages/shop-page';

test('a product can be added to the cart', { tag: '@smoke' }, async ({ page }) => {
  const shop = new ShopPage(page);
  await shop.open();
  await shop.product('Ceramic Mug').addToCart();
  await expect(shop.cartCount).toHaveText('1');
});

// lesson:setup-data
test('tax and shipping are added to the total', async ({ page, api }) => {
  // The API fills the cart, so this test is only about the total.
  const added = await api.post('/api/cart/items', { data: { productId: 11, quantity: 2 } });
  await expect(added).toBeOK();

  const shop = new ShopPage(page);
  await shop.open();

  // 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
  await expect(shop.total).toHaveText('$38.28');
});
// end:setup-data
