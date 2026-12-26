from pages.test_id import test_id


def test_waits_for_what_the_user_waits_for(driver, wait, open_page):
    open_page("/practice/dynamic-loading")

    # lesson:waits
    driver.find_element(*test_id("add-new")).click()

    # Checks again and again until it is true, for up to 10 seconds.
    wait.until(lambda d: d.find_element(*test_id("new-message")).is_displayed())

    # Wait for the exact state you need, not only for the element.
    driver.find_element(*test_id("random-start")).click()
    wait.until(lambda d: d.find_element(*test_id("random-result")).text == "Done.")
    # end:waits
