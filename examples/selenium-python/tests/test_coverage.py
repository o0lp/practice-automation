# lesson:coverage
import pytest

from pages.test_id import test_id


@pytest.mark.regression
def test_every_page_opens(driver, open_page, api):
    """One quick check of every page. New pages join by themselves."""
    for entry in api("GET", "/catalog.json").json()["pages"]:
        open_page(entry["path"])
        assert driver.find_element(*test_id("page-title")).text == entry["title"]
# end:coverage
