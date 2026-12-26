package practice.pages;

// lesson:page-object
import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

public class LoginPage {
  private final Page page;
  private final Locator username;
  private final Locator password;
  private final Locator signIn;
  public final Locator error;

  public LoginPage(Page page) {
    this.page = page;
    username = page.getByTestId("username");
    password = page.getByTestId("password");
    signIn = page.getByTestId("sign-in");
    error = page.getByTestId("login-error");
  }

  public void open() {
    page.navigate("/practice/login");
  }

  public void signIn(String username, String password) {
    this.username.fill(username);
    this.password.fill(password);
    signIn.click();
  }
}
// end:page-object
