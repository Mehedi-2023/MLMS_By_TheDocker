from datetime import timedelta

from django.utils import timezone
from drf_spectacular.extensions import OpenApiAuthenticationExtension
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed

from .models import UserSession
from .services import hash_token


class SessionTokenAuthentication(BaseAuthentication):
    """`Authorization: Bearer <token>` backed by a server-side session that can be revoked at once."""

    def authenticate(self, request):
        header = get_authorization_header(request).split()
        if not header or header[0].lower() != b"bearer":
            return None
        if len(header) != 2:
            raise AuthenticationFailed("Invalid authorization header.")
        now = timezone.now()
        session = (
            UserSession.objects.select_related("user__branch")
            .filter(
                token_hash=hash_token(header[1].decode("latin-1")),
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
