package practice;

// lesson:first-test
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.*;
import org.openqa.selenium.support.ui.*;

class FirstTest {
  static final String BASE_URL = System.getenv().getOrDefault("BASE_URL", "http://localhost:8787");

  @Test
  void clickingTheButtonShowsAMessage() {
    WebDriver driver = new ChromeDriver(new ChromeOptions().addArguments("--headless=new"));
    try {
      driver.get(BASE_URL + "/practice/buttons");

      driver.findElement(By.cssSelector("[data-testid='click']")).click();

      new WebDriverWait(driver, Duration.ofSeconds(5)).until(
          ExpectedConditions.textToBe(By.cssSelector("[data-testid='click-result']"), "You clicked."));
    } finally {
      driver.quit();
    }
  }
}
// end:first-test
