import pytest
from django.test import RequestFactory

from common.middleware import resolve_client_ip


@pytest.mark.parametrize("proxies, expected", [(0, "10.0.0.1"), (1, "2.2.2.2"), (3, "10.0.0.1")])
def test_forwarded_header_is_only_trusted_from_known_proxies(settings, proxies, expected):
    settings.TRUSTED_PROXY_COUNT = proxies
    request = RequestFactory().get("/", REMOTE_ADDR="10.0.0.1", HTTP_X_FORWARDED_FOR="6.6.6.6, 2.2.2.2")
    assert resolve_client_ip(request) == expected
