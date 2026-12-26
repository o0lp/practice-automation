# lesson:page-object
from selenium.webdriver.support import expected_conditions as ec

from pages.test_id import test_id


class LoginPage:
    USERNAME = test_id("username")
    PASSWORD = test_id("password")
    SIGN_IN = test_id("sign-in")
    ERROR = test_id("login-error")

    def __init__(self, driver, wait):
        self._driver = driver
        self._wait = wait

    def sign_in(self, username: str, password: str):
        self._driver.find_element(*self.USERNAME).send_keys(username)
        self._driver.find_element(*self.PASSWORD).send_keys(password)
        self._driver.find_element(*self.SIGN_IN).click()

    def error(self) -> str:
        """Waits for the message, because it arrives after the server answers."""
        return self._wait.until(ec.visibility_of_element_located(self.ERROR)).text
# end:page-object
