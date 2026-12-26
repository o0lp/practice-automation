package practice;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Map;
import org.junit.jupiter.api.*;
import practice.pages.ShopPage;

class ShopTest extends PracticeTest {
  @Test
  @Tag("smoke")
  void aProductCanBeAddedToTheCart() {
    open("/practice/shop");
    var shop = new ShopPage(driver, wait);
    shop.product("Ceramic Mug").addToCart();
    shop.waitForCartCount("1");
  }

  // lesson:setup-data
  @Test
  void taxAndShippingAreAddedToTheTotal() {
    // The API fills the cart, so this test is only about the total.
    api().body(Map.of("productId", 11, "quantity", 2)).post("/api/cart/items").then().statusCode(201);

    open("/practice/shop");

    // 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
    assertEquals("$38.28", new ShopPage(driver, wait).total());
  }
  // end:setup-data
}
