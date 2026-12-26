# lesson:api-test
import pytest
from playwright.sync_api import APIRequestContext


@pytest.mark.smoke
def test_a_new_todo_can_be_read_back(api: APIRequestContext):
    created = api.post("/api/todos", data={"title": "Learn API testing"})
    assert created.status == 201

    read = api.get(created.headers["location"])
    assert read.json()["title"] == "Learn API testing"


def test_a_todo_without_a_title_is_refused(api: APIRequestContext):
    response = api.post("/api/todos", data={"title": ""})

    assert response.status == 422
    assert response.json()["errors"][0]["field"] == "title"
# end:api-test
