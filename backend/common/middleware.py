from contextvars import ContextVar

from django.conf import settings

_client_ip: ContextVar[str] = ContextVar("client_ip", default="127.0.0.1")


def get_client_ip() -> str:
    return _client_ip.get()


def resolve_client_ip(request) -> str:
    """Trust X-Forwarded-For only for the configured number of proxies."""
    proxies = settings.TRUSTED_PROXY_COUNT
    if proxies:
        forwarded = [p.strip() for p in request.META.get("HTTP_X_FORWARDED_FOR", "").split(",") if p.strip()]
        if len(forwarded) >= proxies:
            return forwarded[-proxies]
    return request.META.get("REMOTE_ADDR") or "127.0.0.1"


class ClientIPMiddleware:
    """Makes the client IP available to audit logging without passing the request around."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = _client_ip.set(resolve_client_ip(request))
        try:
            return self.get_response(request)
        finally:
            _client_ip.reset(token)
