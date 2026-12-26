import pytest
from playwright.sync_api import APIRequestContext, Page, expect

from pages.shop_page import ShopPage


@pytest.mark.smoke
def test_a_product_can_be_added_to_the_cart(page: Page):
    shop = ShopPage(page)
    shop.open()
    shop.product("Ceramic Mug").add_to_cart()
    expect(shop.cart_count).to_have_text("1")


# lesson:setup-data
def test_tax_and_shipping_are_added_to_the_total(page: Page, api: APIRequestContext):
    # The API fills the cart, so this test is only about the total.
    added = api.post("/api/cart/items", data={"productId": 11, "quantity": 2})
    expect(added).to_be_ok()

    shop = ShopPage(page)
    shop.open()

    # 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
    expect(shop.total).to_have_text("$38.28")
# end:setup-data
