package practice;

// lesson:first-test
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.junit.UsePlaywright;
import org.junit.jupiter.api.Test;

@UsePlaywright
class FirstTest {
  static final String BASE_URL = System.getenv().getOrDefault("BASE_URL", "http://localhost:8787");

  @Test
  void clickingTheButtonShowsAMessage(Page page) {
    page.navigate(BASE_URL + "/practice/buttons");

    page.getByTestId("click").click();

    assertThat(page.getByTestId("click-result")).hasText("You clicked.");
  }
}
// end:first-test
