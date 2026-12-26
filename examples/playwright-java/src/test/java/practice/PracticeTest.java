package practice;

// lesson:base
import com.microsoft.playwright.*;
import com.microsoft.playwright.junit.*;
import com.microsoft.playwright.options.Cookie;
import java.util.*;
import org.junit.jupiter.api.*;

/** Gives every test its own data, and keeps a trace when a test fails. */
@UsePlaywright(PracticeTest.Config.class)
public abstract class PracticeTest {
  static final String BASE_URL = System.getenv().getOrDefault("BASE_URL", "http://localhost:8787");

  public static class Config implements OptionsFactory {
    @Override
    public Options getOptions() {
      return new Options().setBaseUrl(BASE_URL).setTrace(Options.Trace.RETAIN_ON_FAILURE);
    }
  }

  protected APIRequestContext api;

  @BeforeEach
  void useOwnSandbox(Playwright playwright, BrowserContext context) {
    String sandbox = "test-" + UUID.randomUUID();
    api = playwright.request().newContext(new APIRequest.NewContextOptions()
        .setBaseURL(BASE_URL)
        .setExtraHTTPHeaders(Map.of("X-Sandbox-Id", sandbox)));
    context.addCookies(List.of(new Cookie("sandbox", sandbox).setUrl(BASE_URL)));
  }

  @AfterEach
  void closeApi() {
    api.dispose();
  }
}
// end:base
