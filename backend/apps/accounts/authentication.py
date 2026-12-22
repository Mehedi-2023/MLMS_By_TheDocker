from datetime import timedelta

from django.utils import timezone
from drf_spectacular.extensions import OpenApiAuthenticationExtension
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied

from .cookies import SESSION_COOKIE, is_web_app
from .models import UserSession
from .services import hash_token


class SessionTokenAuthentication(BaseAuthentication):
    """
    A server-side session that can be revoked at once. API clients send `Authorization: Bearer <token>`;
    the website sends the same token in an HttpOnly cookie.
    """

    def authenticate(self, request):
        header = get_authorization_header(request).split()
        if header and header[0].lower() == b"bearer":
            if len(header) != 2:
                raise AuthenticationFailed("Invalid authorization header.")
            return self._resume(header[1].decode("latin-1"))
        token = request.COOKIES.get(SESSION_COOKIE)
        if not token:
            return None
        resumed = self._resume(token)
        # Browsers attach cookies on their own, so changes must prove they come from the website.
        if request.method not in ("GET", "HEAD", "OPTIONS") and not is_web_app(request):
            raise PermissionDenied("This request did not come from the website.", code="csrf_failed")
        return resumed

    def _resume(self, token: str):
        now = timezone.now()
        session = (
            UserSession.objects.select_related("user__branch")
            .filter(
                token_hash=hash_token(token),
                revoked_at__isnull=True,
                expires_at__gt=now,
                user__is_active=True,
            )
            .first()
        )
        if session is None:
            raise AuthenticationFailed("Invalid, expired or revoked session.")
        if now - session.last_seen_at > timedelta(minutes=1):
            UserSession.objects.filter(pk=session.pk).update(last_seen_at=now)
        return session.user, session

    def authenticate_header(self, request):
        return "Bearer"


class SessionTokenScheme(OpenApiAuthenticationExtension):
    target_class = SessionTokenAuthentication
    name = "sessionToken"

    def get_security_definition(self, auto_schema):
        return {"type": "http", "scheme": "bearer"}
