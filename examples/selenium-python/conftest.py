# lesson:base
import os
import uuid
from pathlib import Path

import pytest
import requests
from selenium import webdriver
from selenium.webdriver.support.wait import WebDriverWait

BASE_URL = os.environ.get("BASE_URL", "http://localhost:8787")


@pytest.fixture
def sandbox():
    """Gives every test its own data."""
    return f"test-{uuid.uuid4()}"


@pytest.fixture
def driver(request):
    options = webdriver.ChromeOptions()
    options.add_argument("--headless=new")
    options.add_argument("--window-size=1280,900")
    driver = webdriver.Chrome(options=options)
    yield driver
    if getattr(request.node, "failed", False):
        Path("screenshots").mkdir(exist_ok=True)
        driver.save_screenshot(f"screenshots/{request.node.name}.png")
    driver.quit()


@pytest.fixture
def wait(driver):
    return WebDriverWait(driver, 10)


@pytest.fixture
def open_page(driver, wait, sandbox):
    """Opens a page in this test's sandbox and waits until its controls respond."""

    def open_page(path):
        driver.get(f"{BASE_URL}{path}?sandbox={sandbox}")
        wait.until(lambda d: d.find_element("css selector", "html[data-ready='true']"))

    return open_page


@pytest.fixture
def api(sandbox):
    """Sends requests to the API in the same sandbox as the browser."""
    with requests.Session() as session:
        session.headers["X-Sandbox-Id"] = sandbox
        yield lambda method, path, **kwargs: session.request(method, BASE_URL + path, timeout=10, **kwargs)


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item, call):
    report = yield
    item.failed = getattr(item, "failed", False) or report.failed
    return report
# end:base
