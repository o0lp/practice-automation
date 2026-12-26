# lesson:first-test
import os

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.wait import WebDriverWait

BASE_URL = os.environ.get("BASE_URL", "http://localhost:8787")


def test_clicking_the_button_shows_a_message():
    options = webdriver.ChromeOptions()
    options.add_argument("--headless=new")
    with webdriver.Chrome(options=options) as driver:
        driver.get(f"{BASE_URL}/practice/buttons")

        driver.find_element(By.CSS_SELECTOR, "[data-testid='click']").click()

        WebDriverWait(driver, 5).until(
            lambda d: d.find_element(By.CSS_SELECTOR, "[data-testid='click-result']").text == "You clicked."
        )
# end:first-test
