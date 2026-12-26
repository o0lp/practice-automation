package practice.pages;

// lesson:component
import static org.openqa.selenium.support.ui.ExpectedConditions.textToBe;
import static practice.pages.TestId.testId;

import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.WebDriverWait;

public class ShopPage {
  private final WebDriverWait wait;

  public ShopPage(WebDriverWait wait) {
    this.wait = wait;
  }

  public ProductCard product(String name) {
    return new ProductCard(wait.until(d -> d.findElements(testId("product")).stream()
        .filter(card -> card.findElement(testId("product-name")).getText().equals(name))
        .findFirst()
        .orElse(null)));
  }

  public void waitForTotal(String total) {
    wait.until(textToBe(testId("total"), total));
  }

  public void waitForCartCount(String count) {
    wait.until(textToBe(testId("cart-count"), count));
  }

  /** One product in the list. Every search starts from its own card. */
  public record ProductCard(WebElement card) {
    public void addToCart() {
      card.findElement(testId("add-to-cart")).click();
    }
  }
}
// end:component
