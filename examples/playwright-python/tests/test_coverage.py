# lesson:coverage
import pytest
from playwright.sync_api import APIRequestContext, Page, expect


@pytest.mark.regression
def test_every_page_opens(page: Page, api: APIRequestContext):
    """One quick check of every page. New pages join by themselves."""
    for entry in api.get("/catalog.json").json()["pages"]:
        page.goto(entry["path"])
        expect(page.get_by_test_id("page-title")).to_have_text(entry["title"])
# end:coverage
