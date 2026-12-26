package practice.pages;

// lesson:page-object
import static org.openqa.selenium.support.ui.ExpectedConditions.visibilityOfElementLocated;
import static practice.pages.TestId.testId;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.WebDriverWait;

public class LoginPage {
  private static final By USERNAME = testId("username");
  private static final By PASSWORD = testId("password");
  private static final By SIGN_IN = testId("sign-in");
  private static final By ERROR = testId("login-error");

  private final WebDriver driver;
  private final WebDriverWait wait;

  public LoginPage(WebDriver driver, WebDriverWait wait) {
    this.driver = driver;
    this.wait = wait;
  }

  public void signIn(String username, String password) {
    driver.findElement(USERNAME).sendKeys(username);
    driver.findElement(PASSWORD).sendKeys(password);
    driver.findElement(SIGN_IN).click();
  }

  /** Waits for the message, because it arrives after the server answers. */
  public String error() {
    return wait.until(visibilityOfElementLocated(ERROR)).getText();
  }
}
// end:page-object
