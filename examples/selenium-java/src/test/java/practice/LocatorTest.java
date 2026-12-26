package practice;

import static org.openqa.selenium.support.ui.ExpectedConditions.numberOfElementsToBe;
import static practice.pages.TestId.testId;

import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebElement;

class LocatorTest extends PracticeTest {
  @Test
  void findsOneRowAmongMany() {
    open("/practice/todo-list");

    // lesson:locators
    // By test id: made for tests, so a new design doesn't break it.
    WebElement title = driver.findElement(By.cssSelector("[data-testid='new-title']"));

    // By exact text: XPath can do this, and CSS can't.
    WebElement add = driver.findElement(By.xpath("//button[normalize-space()='Add']"));

    // One row among many: find the row by its text, then look inside it.
    // The list loads after the page, so wait for it.
    WebElement row = wait.until(d ->
        d.findElement(By.xpath("//li[@data-testid='todo'][contains(., 'Choose reliable locators')]")));
    WebElement delete = row.findElement(By.cssSelector("[data-testid='delete-todo']"));
    // end:locators

    title.sendKeys("Learn locators");
    delete.click();
    wait.until(numberOfElementsToBe(testId("todo"), 4));
    add.click();
    wait.until(numberOfElementsToBe(testId("todo"), 5));
  }
}
