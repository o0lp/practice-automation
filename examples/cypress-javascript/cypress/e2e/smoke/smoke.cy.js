import { LoginPage } from '../../pages/login-page';
import { ShopPage } from '../../pages/shop-page';

it('signs a customer in', () => {
  const login = new LoginPage();
  login.open();
  login.signIn('standard', 'Practice123!');
  cy.getByTestId('user-name').should('have.text', 'Sam Standard');
});

it('adds a product to the cart', () => {
  const shop = new ShopPage();
  shop.open();
  shop.product('Ceramic Mug').addToCart();
  shop.cartCount.should('have.text', '1');
});
