package practice;

// lesson:page-object-test
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Page;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import practice.pages.LoginPage;

class LoginTest extends PracticeTest {
  LoginPage login;

  @BeforeEach
  void openLogin(Page page) {
    login = new LoginPage(page);
    login.open();
  }

  @Test
  @Tag("smoke")
  void aCustomerCanSignIn(Page page) {
    login.signIn("standard", "Practice123!");

    assertThat(page.getByTestId("user-name")).hasText("Sam Standard");
  }

  @ParameterizedTest
  @CsvSource({
    "standard, wrong, The username or password is incorrect.",
    "locked, Practice123!, This account is locked. Contact support.",
  })
  void aRefusedUserSeesWhy(String username, String password, String message) {
    login.signIn(username, password);

    assertThat(login.error).hasText(message);
  }
}
// end:page-object-test
