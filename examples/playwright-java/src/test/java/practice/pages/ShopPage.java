package practice.pages;

// lesson:component
import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;

public class ShopPage {
  private final Page page;
  public final Locator cartCount;
  public final Locator total;

  public ShopPage(Page page) {
    this.page = page;
    cartCount = page.getByTestId("cart-count");
    total = page.getByTestId("total");
  }

  public void open() {
    page.navigate("/practice/shop");
  }

  public ProductCard product(String name) {
    Locator heading = page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setName(name));
    return new ProductCard(page.getByTestId("product").filter(new Locator.FilterOptions().setHas(heading)));
  }

  /** One product in the list. Every locator starts from its own card. */
  public record ProductCard(Locator card) {
    public void addToCart() {
      card.getByTestId("add-to-cart").click();
    }
  }
}
// end:component
