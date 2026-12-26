package practice;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.RequestOptions;
import java.util.Map;
import org.junit.jupiter.api.*;
import practice.pages.ShopPage;

class ShopTest extends PracticeTest {
  @Test
  @Tag("smoke")
  void aProductCanBeAddedToTheCart(Page page) {
    var shop = new ShopPage(page);
    shop.open();
    shop.product("Ceramic Mug").addToCart();
    assertThat(shop.cartCount).hasText("1");
  }

  // lesson:setup-data
  @Test
  void taxAndShippingAreAddedToTheTotal(Page page) {
    // The API fills the cart, so this test is only about the total.
    var item = Map.of("productId", 11, "quantity", 2);
    assertThat(api.post("/api/cart/items", RequestOptions.create().setData(item))).isOK();

    var shop = new ShopPage(page);
    shop.open();

    // 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
    assertThat(shop.total).hasText("$38.28");
  }
  // end:setup-data
}
