package practice;

// lesson:page-object-test
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.openqa.selenium.support.ui.ExpectedConditions.textToBe;
import static practice.pages.TestId.testId;

import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import practice.pages.LoginPage;

class LoginTest extends PracticeTest {
  LoginPage login;

  @BeforeEach
  void openLogin() {
    open("/practice/login");
    login = new LoginPage(driver, wait);
  }

  @Test
  @Tag("smoke")
  void aCustomerCanSignIn() {
    login.signIn("standard", "Practice123!");

    wait.until(textToBe(testId("user-name"), "Sam Standard"));
  }

  @ParameterizedTest
  @CsvSource({
    "standard, wrong, The username or password is incorrect.",
    "locked, Practice123!, This account is locked. Contact support.",
  })
  void aRefusedUserSeesWhy(String username, String password, String message) {
    login.signIn(username, password);

    assertEquals(message, login.error());
  }
}
// end:page-object-test
