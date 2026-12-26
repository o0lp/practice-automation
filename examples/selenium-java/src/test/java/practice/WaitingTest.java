package practice;

import static org.openqa.selenium.support.ui.ExpectedConditions.*;
import static practice.pages.TestId.testId;

import org.junit.jupiter.api.Test;

class WaitingTest extends PracticeTest {
  @Test
  void waitsForWhatTheUserWaitsFor() {
    open("/practice/dynamic-loading");

    // lesson:waits
    driver.findElement(testId("add-new")).click();

    // Checks again and again until it is true, for up to 10 seconds.
    wait.until(visibilityOfElementLocated(testId("new-message")));

    // Wait for the exact state you need, not only for the element.
    driver.findElement(testId("random-start")).click();
    wait.until(textToBe(testId("random-result"), "Done."));
    // end:waits
  }
}
