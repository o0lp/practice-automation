# lesson:first-test
from playwright.sync_api import Page, expect


def test_clicking_the_button_shows_a_message(page: Page):
    page.goto("/practice/buttons")

    page.get_by_test_id("click").click()

    expect(page.get_by_test_id("click-result")).to_have_text("You clicked.")
# end:first-test
