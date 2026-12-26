from selenium.webdriver.common.by import By

from pages.test_id import test_id


def test_finds_one_row_among_many(driver, wait, open_page):
    open_page("/practice/todo-list")

    # lesson:locators
    # By test id: made for tests, so a new design doesn't break it.
    title = driver.find_element(By.CSS_SELECTOR, "[data-testid='new-title']")

    # By exact text: XPath can do this, and CSS can't.
    add = driver.find_element(By.XPATH, "//button[normalize-space()='Add']")

    # One row among many: find the row by its text, then look inside it.
    # The list loads after the page, so wait for it.
    row = wait.until(
        lambda d: d.find_element(By.XPATH, "//li[@data-testid='todo'][contains(., 'Choose reliable locators')]")
    )
    delete = row.find_element(By.CSS_SELECTOR, "[data-testid='delete-todo']")
    # end:locators

    title.send_keys("Learn locators")
    delete.click()
    wait.until(lambda d: len(d.find_elements(*test_id("todo"))) == 4)
    add.click()
    wait.until(lambda d: len(d.find_elements(*test_id("todo"))) == 5)
