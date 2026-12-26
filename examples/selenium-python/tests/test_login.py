# lesson:page-object-test
import pytest

from pages.login_page import LoginPage
from pages.test_id import test_id


@pytest.fixture
def login(driver, wait, open_page):
    open_page("/practice/login")
    return LoginPage(driver, wait)


@pytest.mark.smoke
def test_a_customer_can_sign_in(wait, login):
    login.sign_in("standard", "Practice123!")

    wait.until(lambda d: d.find_element(*test_id("user-name")).text == "Sam Standard")


@pytest.mark.parametrize(
    ("username", "password", "message"),
    [
        ("standard", "wrong", "The username or password is incorrect."),
        ("locked", "Practice123!", "This account is locked. Contact support."),
    ],
)
def test_a_refused_user_sees_why(login, username, password, message):
    login.sign_in(username, password)

    assert login.error() == message
# end:page-object-test
