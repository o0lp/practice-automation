from selenium.webdriver.common.by import By


def test_id(value: str):
    """Finds elements by data-testid, which Selenium has no method for."""
    return By.CSS_SELECTOR, f"[data-testid='{value}']"


test_id.__test__ = False  # Its name starts with test_, but it isn't one.
