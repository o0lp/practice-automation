package practice.pages;

import org.openqa.selenium.By;

/** Finds elements by data-testid, which Selenium has no method for. */
public final class TestId {
  private TestId() {}

  public static By testId(String id) {
    return By.cssSelector("[data-testid='" + id + "']");
  }
}
