"""Runs against MySQL (database test_<DB_NAME>) so row locks and decimals match production."""

from .base import *

DEBUG = False
SECRET_KEY = "test-only-secret-key-that-is-long-enough"
DATA_ENCRYPTION_KEY = "test-only-encryption-key-long-enough"
ALLOWED_HOSTS = ["testserver"]
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
REST_FRAMEWORK = {**REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": {"auth": None, "public": None}}
