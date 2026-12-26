package practice;

// lesson:coverage
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.google.gson.JsonParser;
import com.microsoft.playwright.Page;
import org.junit.jupiter.api.*;

/** One quick check of every page. New pages join by themselves. */
@Tag("regression")
class CoverageTest extends PracticeTest {
  @Test
  void everyPageOpens(Page page) {
    var catalog = JsonParser.parseString(api.get("/catalog.json").text()).getAsJsonObject();

    for (var item : catalog.getAsJsonArray("pages")) {
      var entry = item.getAsJsonObject();
      page.navigate(entry.get("path").getAsString());
      assertThat(page.getByTestId("page-title")).hasText(entry.get("title").getAsString());
    }
  }
}
// end:coverage
