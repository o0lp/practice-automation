# lesson:component
from playwright.sync_api import Locator, Page


class ProductCard:
    """One product in the list. Every locator starts from its own card."""

    def __init__(self, card: Locator):
        self._card = card

    def add_to_cart(self):
        self._card.get_by_test_id("add-to-cart").click()


class ShopPage:
    def __init__(self, page: Page):
        self._page = page
        self.cart_count = page.get_by_test_id("cart-count")
        self.total = page.get_by_test_id("total")

    def open(self):
        self._page.goto("/practice/shop")

    def product(self, name: str) -> ProductCard:
        heading = self._page.get_by_role("heading", name=name)
        return ProductCard(self._page.get_by_test_id("product").filter(has=heading))
# end:component
