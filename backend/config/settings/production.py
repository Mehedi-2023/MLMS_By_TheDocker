from django.core.exceptions import ImproperlyConfigured

from .base import *

DEBUG = False


def _require_secret(name: str) -> str:
    value = os.getenv(name, "").strip()
    lowered = value.lower()
    placeholder = any(word in lowered for word in ("replace", "change", "example", "override", "unsafe"))
    if len(value) < 32 or placeholder:
        raise ImproperlyConfigured(
            f"{name} must be set to a random value of at least 32 characters. Generate one with: "
            'python -c "import secrets; print(secrets.token_urlsafe(48))"'
        )
    return value


SECRET_KEY = _require_secret("SECRET_KEY")
DATA_ENCRYPTION_KEY = _require_secret("DATA_ENCRYPTION_KEY")
if SECRET_KEY == DATA_ENCRYPTION_KEY:
    raise ImproperlyConfigured("SECRET_KEY and DATA_ENCRYPTION_KEY must be different.")

ALLOWED_HOSTS = env_list("ALLOWED_HOSTS")
if not ALLOWED_HOSTS:
    raise ImproperlyConfigured("ALLOWED_HOSTS must list the public host names.")
if not DATABASES["default"]["PASSWORD"]:
    raise ImproperlyConfigured("DB_PASSWORD must be set.")

CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS")

SECURE_SSL_REDIRECT = True
if TRUSTED_PROXY_COUNT:
    # The proxy must overwrite X-Forwarded-Proto, otherwise clients could spoof HTTPS.
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_CONTENT_TYPE_NOSNIFF = True

SPECTACULAR_SETTINGS = {**SPECTACULAR_SETTINGS, "SERVE_PERMISSIONS": ["common.permissions.IsStaffMember"]}
