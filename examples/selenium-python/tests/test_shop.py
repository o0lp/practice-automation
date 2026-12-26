import pytest

from pages.shop_page import ShopPage


@pytest.mark.smoke
def test_a_product_can_be_added_to_the_cart(driver, wait, open_page):
    open_page("/practice/shop")
    shop = ShopPage(driver, wait)
    shop.product("Ceramic Mug").add_to_cart()
    shop.wait_for_cart_count("1")


# lesson:setup-data
def test_tax_and_shipping_are_added_to_the_total(driver, wait, open_page, api):
    # The API fills the cart, so this test is only about the total.
    api("POST", "/api/cart/items", json={"productId": 11, "quantity": 2}).raise_for_status()

    open_page("/practice/shop")

    # 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
    assert ShopPage(driver, wait).total == "$38.28"
# end:setup-data
