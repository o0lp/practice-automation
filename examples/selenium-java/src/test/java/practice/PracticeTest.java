package practice;

// lesson:base
import static io.restassured.RestAssured.given;

import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import java.nio.file.*;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.*;
import org.openqa.selenium.*;
import org.openqa.selenium.chrome.*;
import org.openqa.selenium.support.ui.WebDriverWait;

/** Gives every test its own browser and data, and keeps a screenshot when a test fails. */
public abstract class PracticeTest {
  static final String BASE_URL = System.getenv().getOrDefault("BASE_URL", "http://localhost:8787");

  protected final String sandbox = "test-" + UUID.randomUUID();
  protected WebDriver driver;
  protected WebDriverWait wait;

  @BeforeEach
  void startBrowser() {
    driver = new ChromeDriver(new ChromeOptions().addArguments("--headless=new", "--window-size=1280,900"));
    wait = new WebDriverWait(driver, Duration.ofSeconds(10));
  }

  /** Opens a page in this test's sandbox and waits until its controls respond. */
  protected void open(String path) {
    driver.get(BASE_URL + path + "?sandbox=" + sandbox);
    wait.until(d -> d.findElement(By.cssSelector("html[data-ready='true']")));
  }

  /** Starts a request to the API in the same sandbox as the browser. */
  protected RequestSpecification api() {
    return given().baseUri(BASE_URL).header("X-Sandbox-Id", sandbox).contentType(ContentType.JSON);
  }

  // Runs before the browser closes, while there is still a page to photograph.
  @RegisterExtension
  final AfterTestExecutionCallback screenshot = context -> {
    if (context.getExecutionException().isEmpty()) return;
    byte[] image = ((TakesScreenshot) driver).getScreenshotAs(OutputType.BYTES);
    Path folder = Files.createDirectories(Path.of("target", "screenshots"));
    Files.write(folder.resolve(sandbox + ".png"), image);
  };

  @AfterEach
  void closeBrowser() {
    driver.quit();
  }
}
// end:base
