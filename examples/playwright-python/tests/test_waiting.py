from playwright.sync_api import Page, expect


def test_waits_for_what_the_user_waits_for(page: Page):
    page.goto("/practice/dynamic-loading")

    # lesson:waits
    page.get_by_test_id("add-new").click()

    # Checks again and again until it is true, for up to 5 seconds.
    expect(page.get_by_test_id("new-message")).to_be_visible()

    # Something slower than usual gets its own limit.
    page.get_by_test_id("random-start").click()
    expect(page.get_by_test_id("random-result")).to_have_text("Done.", timeout=10_000)
    # end:waits
