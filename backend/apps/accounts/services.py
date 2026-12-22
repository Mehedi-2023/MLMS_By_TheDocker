import hashlib
import secrets
from dataclasses import dataclass
from datetime import timedelta

from django.contrib.auth.hashers import make_password
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, AuthenticationFailed, PermissionDenied

from apps.audit_logs.services import record_audit
from apps.notifications.services import RuleCode, notify_administrators, send_alert
from common.exceptions import BusinessRuleError
from common.middleware import get_client_ip

from .models import User, UserRole, UserSession

SESSION_LIFETIME = timedelta(hours=12)
LOCKOUT_ATTEMPTS = 5
LOCKOUT_DURATION = timedelta(minutes=10)
WRONG_PAGE = {
    "staff": "This is a staff account. Please sign in on the admin page (/admin).",
    "customer": "This page is for staff only. Customers sign in on the website (/login).",
}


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


def create_session(user: User, user_agent: str) -> IssuedSession:
    token = secrets.token_urlsafe(32)
    now = timezone.now()
    session = UserSession.objects.create(
        user=user,
        token_hash=hash_token(token),
        ip_address=get_client_ip(),
        user_agent=user_agent[:180],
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
    user = User.objects.create_user(email, full_name, UserRole.BORROWER, password, branch=branch)
    issued = create_session(user, user_agent)
    record_audit(
        actor=user, action="USER_REGISTERED", entity_type="user", entity_id=user.pk, metadata={"role": user.role}
    )
    return issued


def sign_in(*, email: str, password: str, user_agent: str, account_type: str | None = None) -> IssuedSession:
    # Failures are returned, not raised, so counters and audit rows are committed first.
    result = _sign_in(email.strip().lower(), password, user_agent, account_type)
    if isinstance(result, APIException):
        raise result
    return result


@transaction.atomic
def _sign_in(email, password, user_agent, account_type):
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

    # Checked only after the password, so it reveals nothing about other people's accounts.
    actual_type = "customer" if user.role == UserRole.BORROWER else "staff"
    if account_type and account_type != actual_type:
        record_audit(
            actor=user, action="AUTH_LOGIN_FAILED", entity_type="user", entity_id=user.pk,
            metadata={"reason": "wrong_sign_in_page"},
        )
        return PermissionDenied(WRONG_PAGE[actual_type], code="wrong_sign_in_page")

    issued = create_session(user, user_agent)
    record_audit(actor=user, action="AUTH_LOGIN_SUCCESS", entity_type="session", entity_id=issued.session.pk)
    return issued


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
        "Please sign in with the password they gave you.",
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
