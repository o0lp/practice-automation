# lesson:page-object
from playwright.sync_api import Page


class LoginPage:
    def __init__(self, page: Page):
        self._page = page
        self._username = page.get_by_test_id("username")
        self._password = page.get_by_test_id("password")
        self._sign_in = page.get_by_test_id("sign-in")
        self.error = page.get_by_test_id("login-error")

    def open(self):
        self._page.goto("/practice/login")

    def sign_in(self, username: str, password: str):
        self._username.fill(username)
        self._password.fill(password)
        self._sign_in.click()
# end:page-object
