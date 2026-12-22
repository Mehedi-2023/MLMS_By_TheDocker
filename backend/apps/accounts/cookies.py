"""The website's sign-in cookie. Scripts cannot read it, and it ends when the browser closes."""

from django.conf import settings

SESSION_COOKIE = "mlms_session"
COOKIE_PATH = "/api/"


def is_web_app(request) -> bool:
    """Other sites cannot send this header: CORS only allows it for our own origins."""
    return request.headers.get("X-Requested-With") == "MeridianWeb"


def set_session_cookie(request, response, token: str) -> None:
    if is_web_app(request):
        response.set_cookie(
            SESSION_COOKIE,
            token,
            path=COOKIE_PATH,
            secure=settings.SESSION_COOKIE_SECURE,
            httponly=True,
            samesite="Strict",
        )


def clear_session_cookie(response) -> None:
    response.delete_cookie(SESSION_COOKIE, path=COOKIE_PATH, samesite="Strict")
