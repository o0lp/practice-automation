package practice;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;
import org.junit.jupiter.api.Test;

class LocatorTest extends PracticeTest {
  @Test
  void findsOneRowAmongMany(Page page) {
    page.navigate("/practice/todo-list");

    // lesson:locators
    // By test id: made for tests, so a new design doesn't break it.
    Locator title = page.getByTestId("new-title");

    // By role and name: how a person or a screen reader finds it.
    Locator add = page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("Add").setExact(true));

    // One row among many: find the row by its text, then look inside it.
    Locator row = page.getByTestId("todo").filter(new Locator.FilterOptions().setHasText("Choose reliable locators"));
    Locator delete = row.getByTestId("delete-todo");
    // end:locators

    title.fill("Learn locators");
    add.click();
    delete.click();
    assertThat(row).hasCount(0);
    assertThat(page.getByTestId("todo")).hasCount(5);
  }
}
