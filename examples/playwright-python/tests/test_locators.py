from playwright.sync_api import Page, expect


def test_finds_one_row_among_many(page: Page):
    page.goto("/practice/todo-list")

    # lesson:locators
    # By test id: made for tests, so a new design doesn't break it.
    title = page.get_by_test_id("new-title")

    # By role and name: how a person or a screen reader finds it.
    add = page.get_by_role("button", name="Add", exact=True)

    # One row among many: find the row by its text, then look inside it.
    row = page.get_by_test_id("todo").filter(has_text="Choose reliable locators")
    delete = row.get_by_test_id("delete-todo")
    # end:locators

    title.fill("Learn locators")
    add.click()
    delete.click()
    expect(row).to_have_count(0)
    expect(page.get_by_test_id("todo")).to_have_count(5)
