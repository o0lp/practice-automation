package practice;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.assertions.LocatorAssertions.HasTextOptions;
import org.junit.jupiter.api.Test;

class WaitingTest extends PracticeTest {
  @Test
  void waitsForWhatTheUserWaitsFor(Page page) {
    page.navigate("/practice/dynamic-loading");

    // lesson:waits
    page.getByTestId("add-new").click();

    // Checks again and again until it is true, for up to 5 seconds.
    assertThat(page.getByTestId("new-message")).isVisible();

    // Something slower than usual gets its own limit.
    page.getByTestId("random-start").click();
    assertThat(page.getByTestId("random-result")).hasText("Done.", new HasTextOptions().setTimeout(10_000));
    // end:waits
  }
}
