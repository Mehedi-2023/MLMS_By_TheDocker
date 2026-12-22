import hashlib
import secrets
import time
from dataclasses import dataclass
from datetime import timedelta

import pyotp
from django.contrib.auth.hashers import make_password
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework.exceptions import APIException, AuthenticationFailed

from apps.audit_logs.services import record_audit
from apps.notifications.services import RuleCode, notify_administrators, send_alert
from common.exceptions import BusinessRuleError
from common.middleware import get_client_ip
from common.utilities import decrypt_pii, encrypt_pii

from .models import TwoFactorChallenge, User, UserRole, UserSession

SESSION_LIFETIME = timedelta(hours=12)
CHALLENGE_LIFETIME = timedelta(minutes=5)
LOCKOUT_ATTEMPTS = 5
LOCKOUT_DURATION = timedelta(minutes=10)
CHALLENGE_ATTEMPTS = 5
TOTP_STEP_SECONDS = 30
BACKUP_CODE_COUNT = 8


class AccountLocked(APIException):
    status_code = 423
    default_detail = "Account temporarily locked after repeated failed attempts. Try again later."
    default_code = "account_locked"


@dataclass
class IssuedSession:
    token: str
    session: UserSession


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _hash_backup_code(code: str) -> str:
    return salted_hmac("mlms.backup-code", code.strip().upper(), algorithm="sha256").hexdigest()


def create_session(user: User, user_agent: str, two_factor_verified: bool) -> IssuedSession:
    token = secrets.token_urlsafe(32)
    now = timezone.now()
    session = UserSession.objects.create(
        user=user,
        token_hash=hash_token(token),
        ip_address=get_client_ip(),
        user_agent=user_agent[:180],
        two_factor_verified=two_factor_verified,
        expires_at=now + SESSION_LIFETIME,
        last_seen_at=now,
    )
    user.last_login = now
    user.save(update_fields=["last_login"])
    return IssuedSession(token, session)


def revoke_sessions(user: User, exclude: UserSession | None = None) -> None:
    sessions = user.sessions.filter(revoked_at__isnull=True)
    if exclude is not None:
        sessions = sessions.exclude(pk=exclude.pk)
    sessions.update(revoked_at=timezone.now())


@transaction.atomic
def register_borrower(*, email: str, full_name: str, password: str, branch, user_agent: str) -> IssuedSession:
    user = User.objects.create_user(
        email, full_name, UserRole.BORROWER, password, branch=branch, two_factor_required=False
    )
    issued = create_session(user, user_agent, two_factor_verified=False)
    record_audit(
        actor=user, action="USER_REGISTERED", entity_type="user", entity_id=user.pk, metadata={"role": user.role}
    )
    return issued


def sign_in(*, email: str, password: str, user_agent: str) -> tuple[IssuedSession | None, str | None]:
    """Returns (session, None), or (None, challenge token) when a 2FA code is still needed."""
    # Failures are returned, not raised, so counters and audit rows are committed first.
    result = _sign_in(email.strip().lower(), password, user_agent)
    if isinstance(result, APIException):
        raise result
    return result


@transaction.atomic
def _sign_in(email, password, user_agent):
    invalid = AuthenticationFailed("Invalid email or password.")
    user = User.objects.select_for_update().filter(email=email).first()
    if user is None:
        make_password(password)  # Same work as a real check, so timing does not reveal accounts.
        record_audit(
            actor=None, email=email, action="AUTH_LOGIN_FAILED", entity_type="auth", entity_id=email,
            metadata={"reason": "unknown_email"},
        )
        return invalid

    now = timezone.now()
    if user.locked_until and user.locked_until > now:
        return AccountLocked()

    if not user.check_password(password):
        user.failed_login_attempts += 1
        attempts = user.failed_login_attempts
        if attempts >= LOCKOUT_ATTEMPTS:
            user.locked_until = now + LOCKOUT_DURATION
            user.failed_login_attempts = 0
        user.save(update_fields=["failed_login_attempts", "locked_until"])
        record_audit(
            actor=user, action="AUTH_LOGIN_FAILED", entity_type="user", entity_id=user.pk,
            metadata={"attempts": attempts},
        )
        notify_administrators(
            RuleCode.FAILED_LOGIN_SPIKE,
            value=attempts,
            subject=f"Security alert: {attempts} failed sign-in attempts on {user.email}",
            body=f"{user.email} had {attempts} consecutive failed sign-in attempts from {get_client_ip()}.",
            reference=str(user.pk),
        )
        return invalid

    if not user.is_active:
        return AuthenticationFailed("Account is suspended. Contact an Administrator.")

    user.failed_login_attempts = 0
    user.locked_until = None
    user.save(update_fields=["failed_login_attempts", "locked_until"])

    if user.two_factor_enabled:
        token = secrets.token_urlsafe(32)
        TwoFactorChallenge.objects.create(
            user=user, token_hash=hash_token(token), expires_at=now + CHALLENGE_LIFETIME
        )
        record_audit(actor=user, action="AUTH_2FA_CHALLENGE_ISSUED", entity_type="user", entity_id=user.pk)
        return None, token

    issued = create_session(user, user_agent, two_factor_verified=False)
    record_audit(actor=user, action="AUTH_LOGIN_SUCCESS", entity_type="session", entity_id=issued.session.pk)
    return issued, None


def complete_challenge(*, challenge_token: str, code: str, user_agent: str) -> IssuedSession:
    result = _complete_challenge(challenge_token, code, user_agent)
    if isinstance(result, APIException):
        raise result
    return result


@transaction.atomic
def _complete_challenge(challenge_token, code, user_agent):
    now = timezone.now()
    challenge = (
        TwoFactorChallenge.objects.select_for_update()
        .filter(token_hash=hash_token(challenge_token), used_at__isnull=True, expires_at__gt=now)
        .first()
    )
    if challenge is None or challenge.failed_attempts >= CHALLENGE_ATTEMPTS:
        return AuthenticationFailed("Verification expired. Please sign in again.")
    user = User.objects.select_for_update().get(pk=challenge.user_id)
    if not user.is_active or not user.two_factor_enabled:
        return AuthenticationFailed("Verification expired. Please sign in again.")

    used_backup_code = False
    if not _accept_totp(user, user.totp_secret_encrypted, code):
        used_backup_code = _consume_backup_code(user, code)
        if not used_backup_code:
            challenge.failed_attempts += 1
            challenge.save(update_fields=["failed_attempts"])
            record_audit(actor=user, action="AUTH_2FA_FAILED", entity_type="user", entity_id=user.pk)
            return AuthenticationFailed("Invalid verification code.")

    challenge.used_at = now
    challenge.save(update_fields=["used_at"])
    issued = create_session(user, user_agent, two_factor_verified=True)
    record_audit(
        actor=user, action="AUTH_2FA_LOGIN_SUCCESS", entity_type="session", entity_id=issued.session.pk,
        metadata={"used_backup_code": used_backup_code},
    )
    return issued


def _accept_totp(user: User, encrypted_secret: str, code: str) -> bool:
    if not encrypted_secret or not (len(code) == 6 and code.isascii() and code.isdigit()):
        return False
    totp = pyotp.TOTP(decrypt_pii(encrypted_secret))
    current = int(time.time()) // TOTP_STEP_SECONDS
    for step in (current - 1, current, current + 1):
        if step > user.last_totp_step and constant_time_compare(totp.at(step * TOTP_STEP_SECONDS), code):
            user.last_totp_step = step
            user.save(update_fields=["last_totp_step"])
            return True
    return False


def _consume_backup_code(user: User, code: str) -> bool:
    hashed = _hash_backup_code(code)
    remaining = [item for item in user.backup_code_hashes if not constant_time_compare(item, hashed)]
    if len(remaining) == len(user.backup_code_hashes):
        return False
    user.backup_code_hashes = remaining
    user.save(update_fields=["backup_code_hashes"])
    return True


@transaction.atomic
def begin_two_factor_setup(user: User, password: str) -> tuple[str, str]:
    user = User.objects.select_for_update().get(pk=user.pk)
    if not user.check_password(password):
        raise BusinessRuleError("Your current password is incorrect.", code="invalid_password")
    secret = pyotp.random_base32()
    user.pending_totp_secret_encrypted = encrypt_pii(secret)
    user.save(update_fields=["pending_totp_secret_encrypted"])
    record_audit(actor=user, action="AUTH_2FA_SETUP_INITIATED", entity_type="user", entity_id=user.pk)
    return secret, pyotp.TOTP(secret).provisioning_uri(name=user.email, issuer_name="Meridian MLMS")


@transaction.atomic
def confirm_two_factor_setup(user: User, session: UserSession, code: str) -> list[str]:
    user = User.objects.select_for_update().get(pk=user.pk)
    if not user.pending_totp_secret_encrypted:
        raise BusinessRuleError("Start two-factor setup first.")
    user.last_totp_step = 0
    if not _accept_totp(user, user.pending_totp_secret_encrypted, code):
        raise BusinessRuleError("Invalid authenticator code. Try the current code.", code="invalid_code")
    backup_codes = [f"{secrets.token_hex(3)}-{secrets.token_hex(3)}".upper() for _ in range(BACKUP_CODE_COUNT)]
    user.totp_secret_encrypted = user.pending_totp_secret_encrypted
    user.pending_totp_secret_encrypted = ""
    user.two_factor_enabled = True
    user.backup_code_hashes = [_hash_backup_code(item) for item in backup_codes]
    user.save()
    UserSession.objects.filter(pk=session.pk).update(two_factor_verified=True)
    revoke_sessions(user, exclude=session)
    record_audit(actor=user, action="AUTH_2FA_ENABLED", entity_type="user", entity_id=user.pk)
    return backup_codes


def _clear_two_factor(user: User) -> None:
    user.two_factor_enabled = False
    user.totp_secret_encrypted = ""
    user.pending_totp_secret_encrypted = ""
    user.backup_code_hashes = []
    user.save()


@transaction.atomic
def disable_two_factor(user: User, password: str) -> None:
    user = User.objects.select_for_update().get(pk=user.pk)
    if user.two_factor_required:
        raise BusinessRuleError("Two-factor authentication is mandatory for your account.")
    if not user.check_password(password):
        raise BusinessRuleError("Your current password is incorrect.", code="invalid_password")
    _clear_two_factor(user)
    record_audit(actor=user, action="AUTH_2FA_DISABLED", entity_type="user", entity_id=user.pk)


@transaction.atomic
def reset_two_factor(target: User, actor: User) -> None:
    """For staff who lost their device: they must enrol again at next sign-in."""
    target = User.objects.select_for_update().get(pk=target.pk)
    _clear_two_factor(target)
    revoke_sessions(target)
    record_audit(actor=actor, action="ADMIN_2FA_RESET", entity_type="user", entity_id=target.pk)


@transaction.atomic
def create_staff_user(*, actor: User, password: str, **values) -> User:
    user = User.objects.create_user(password=password, **values)
    record_audit(
        actor=actor, action="ADMIN_USER_CREATED", entity_type="user", entity_id=user.pk,
        metadata={"email": user.email, "role": user.role, "branch_id": user.branch_id},
    )
    send_alert(
        RuleCode.ADMIN_ROLE_CHANGE,
        recipient=user.email,
        subject=f"Your Meridian MLMS account ({user.role})",
        body=f"Hello {user.full_name}, an Administrator created your account with the role {user.role}. "
        "Please sign in and set up two-factor authentication.",
        actor=actor,
        reference=str(user.pk),
    )
    return user


@transaction.atomic
def update_staff_user(*, target: User, actor: User, new_password: str | None = None, **changes) -> User:
    target = User.objects.select_for_update().get(pk=target.pk)
    if target.pk == actor.pk and (
        changes.get("is_active", True) is False or changes.get("role", target.role) != target.role
    ):
        raise BusinessRuleError("You cannot suspend yourself or change your own role.")
    previous_role = target.role
    for name, value in changes.items():
        setattr(target, name, value)
    if new_password:
        target.set_password(new_password)
        target.failed_login_attempts = 0
        target.locked_until = None
    target.save()
    role_changed = previous_role != target.role
    if new_password or role_changed or not target.is_active:
        revoke_sessions(target)
    record_audit(
        actor=actor, action="ADMIN_USER_UPDATED", entity_type="user", entity_id=target.pk,
        metadata={
            "previous_role": previous_role,
            "new_role": target.role,
            "is_active": target.is_active,
            "password_reset": bool(new_password),
            "fields": sorted(changes),
        },
    )
    if role_changed:
        send_alert(
            RuleCode.ADMIN_ROLE_CHANGE,
            recipient=target.email,
            subject=f"Your role is now {target.role}",
            body=f"{actor.email} changed your role from {previous_role} to {target.role}.",
            actor=actor,
            reference=str(target.pk),
        )
    return target
