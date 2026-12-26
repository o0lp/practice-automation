package practice;

// lesson:coverage
import static org.junit.jupiter.api.Assertions.assertEquals;
import static practice.pages.TestId.testId;

import java.util.*;
import org.junit.jupiter.api.*;

/** One quick check of every page. New pages join by themselves. */
@Tag("regression")
class CoverageTest extends PracticeTest {
  @Test
  void everyPageOpens() {
    List<Map<String, String>> pages = api().get("/catalog.json").jsonPath().getList("pages");

    for (var entry : pages) {
      open(entry.get("path"));
      assertEquals(entry.get("title"), driver.findElement(testId("page-title")).getText());
    }
  }
}
// end:coverage
