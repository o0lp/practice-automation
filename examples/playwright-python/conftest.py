# lesson:base
import os
import uuid

import pytest


@pytest.fixture(scope="session")
def base_url():
    return os.environ.get("BASE_URL", "http://localhost:8787")


@pytest.fixture
def sandbox():
    """Gives every test its own data."""
    return f"test-{uuid.uuid4()}"


@pytest.fixture
def context(context, base_url, sandbox):
    context.add_cookies([{"name": "sandbox", "value": sandbox, "url": base_url}])
    return context


@pytest.fixture
def api(playwright, base_url, sandbox):
    client = playwright.request.new_context(base_url=base_url, extra_http_headers={"X-Sandbox-Id": sandbox})
    yield client
    client.dispose()
# end:base
