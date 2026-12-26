# lesson:component
from pages.test_id import test_id


class ProductCard:
    """One product in the list. Every search starts from its own card."""

    def __init__(self, card):
        self._card = card

    def add_to_cart(self):
        self._card.find_element(*test_id("add-to-cart")).click()


class ShopPage:
    def __init__(self, driver, wait):
        self._driver = driver
        self._wait = wait

    @property
    def total(self) -> str:
        return self._driver.find_element(*test_id("total")).text

    def product(self, name: str) -> ProductCard:
        def find(driver):
            cards = driver.find_elements(*test_id("product"))
            return next((card for card in cards if card.find_element(*test_id("product-name")).text == name), None)

        return ProductCard(self._wait.until(find))

    def wait_for_cart_count(self, count: str):
        self._wait.until(lambda d: d.find_element(*test_id("cart-count")).text == count)
# end:component
