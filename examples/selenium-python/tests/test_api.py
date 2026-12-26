# lesson:api-test
import pytest


@pytest.mark.smoke
def test_a_new_todo_can_be_read_back(api):
    created = api("POST", "/api/todos", json={"title": "Learn API testing"})
    assert created.status_code == 201

    read = api("GET", created.headers["Location"])
    assert read.json()["title"] == "Learn API testing"


def test_a_todo_without_a_title_is_refused(api):
    response = api("POST", "/api/todos", json={"title": ""})

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "title"
# end:api-test
