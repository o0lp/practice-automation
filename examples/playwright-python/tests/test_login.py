# lesson:page-object-test
import pytest
from playwright.sync_api import Page, expect

from pages.login_page import LoginPage


@pytest.fixture
def login(page: Page):
    login = LoginPage(page)
    login.open()
    return login


@pytest.mark.smoke
def test_a_customer_can_sign_in(page: Page, login: LoginPage):
    login.sign_in("standard", "Practice123!")

    expect(page.get_by_test_id("user-name")).to_have_text("Sam Standard")


@pytest.mark.parametrize(
    ("username", "password", "message"),
    [
        ("standard", "wrong", "The username or password is incorrect."),
        ("locked", "Practice123!", "This account is locked. Contact support."),
    ],
)
def test_a_refused_user_sees_why(login: LoginPage, username, password, message):
    login.sign_in(username, password)

    expect(login.error).to_have_text(message)
# end:page-object-test
