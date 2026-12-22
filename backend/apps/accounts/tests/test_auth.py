from datetime import timedelta

import pyotp
import pytest
from django.core import mail
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import TwoFactorChallenge, User, UserRole, UserSession
from conftest import PASSWORD, client_for, make_user

LOGIN = "/api/v1/auth/login/"


def login(email, password=PASSWORD):
    return APIClient().post(LOGIN, {"email": email, "password": password}, format="json")


def enrol(client):
    secret = client.post("/api/v1/auth/2fa/setup/", {"password": PASSWORD}).data["secret"]
    response = client.post("/api/v1/auth/2fa/verify/", {"code": pyotp.TOTP(secret).now()})
    assert response.status_code == 200, response.data
    return secret, response.data["backup_codes"]


def fresh_code(secret, email):
    """The next code; the previous one was used up during enrolment."""
    User.objects.filter(email=email).update(last_totp_step=0)
    return pyotp.TOTP(secret).now()


@pytest.mark.parametrize("role", [r for r in UserRole.values if r != UserRole.BORROWER])
def test_public_registration_cannot_create_staff(db, role):
    response = APIClient().post(
        "/api/v1/auth/register/",
        {"email": "Eve@Example.com", "full_name": "Eve", "password": PASSWORD, "role": role, "is_staff": True},
        format="json",
    )
    assert response.status_code == 201
    user = User.objects.get(email="eve@example.com")
    assert user.role == UserRole.BORROWER and not user.is_staff


def test_borrower_token_cannot_reach_staff_endpoints(world):
    client = client_for(make_user(UserRole.BORROWER, two_factor_required=False))
    for path in ("members", "loans", "repayments", "savings", "reports/analytics", "audit-logs", "organization",
                 "loan-applications", "accounting/statements", "cash", "auth/users", "notifications/alerts"):
        assert client.get(f"/api/v1/{path}/").status_code == 403, path


def test_staff_without_2fa_can_only_enrol(world):
    user = make_user(UserRole.LOAN_OFFICER, world.main, email="new@example.com", two_factor_enabled=False)
    token = login(user.email).data["token"]
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    blocked = client.get("/api/v1/members/")
    assert blocked.status_code == 403 and blocked.data["code"] == "two_factor_enrolment_required"
    assert client.get("/api/v1/auth/me/").status_code == 200
    enrol(client)
    assert client.get("/api/v1/members/").status_code == 200


def test_login_needs_second_factor(world):
    user = make_user(UserRole.CASHIER, world.main, email="c@example.com", two_factor_enabled=False)
    secret, backup_codes = enrol(client_for(user))
    first = login(user.email)
    assert first.data["requires_2fa"] is True and "token" not in first.data
    challenge = first.data["challenge_token"]
    url = "/api/v1/auth/2fa/challenge/"

    assert APIClient().post(url, {"challenge_token": challenge, "code": "000000"}).status_code == 401
    code = fresh_code(secret, user.email)
    assert APIClient().post(url, {"challenge_token": challenge, "code": code}).data["token"]
    # Neither the challenge nor the code works a second time.
    assert APIClient().post(url, {"challenge_token": challenge, "code": code}).status_code == 401
    second = login(user.email).data["challenge_token"]
    assert APIClient().post(url, {"challenge_token": second, "code": code}).status_code == 401
    # A backup code works exactly once.
    assert APIClient().post(url, {"challenge_token": second, "code": backup_codes[0].lower()}).status_code == 200
    third = login(user.email).data["challenge_token"]
    assert APIClient().post(url, {"challenge_token": third, "code": backup_codes[0]}).status_code == 401


def test_challenge_stops_after_five_wrong_codes(world):
    user = make_user(UserRole.CASHIER, world.main, email="c@example.com", two_factor_enabled=False)
    secret, _ = enrol(client_for(user))
    challenge = login(user.email).data["challenge_token"]
    url = "/api/v1/auth/2fa/challenge/"
    for _ in range(5):
        APIClient().post(url, {"challenge_token": challenge, "code": "bad"})
    assert TwoFactorChallenge.objects.get().failed_attempts == 5
    code = fresh_code(secret, user.email)
    assert APIClient().post(url, {"challenge_token": challenge, "code": code}).status_code == 401


def test_lockout_and_admin_alert(world, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        for _ in range(5):
            assert login(world.cashier.email, "wrong").status_code == 401
    assert login(world.cashier.email).status_code == 423
    assert {m.to[0] for m in mail.outbox} == {world.admin.email}
    User.objects.filter(pk=world.cashier.pk).update(locked_until=timezone.now() - timedelta(seconds=1))
    assert login(world.cashier.email).status_code == 200


def test_sessions_can_be_listed_and_revoked(world):
    one, two = client_for(world.cashier), client_for(world.cashier)
    sessions = one.get("/api/v1/auth/sessions/").data["results"]
    assert len(sessions) == 2
    other = next(s for s in sessions if not s["is_current"])
    assert client_for(world.admin).delete(f"/api/v1/auth/sessions/{other['id']}/").status_code == 404
    assert one.delete(f"/api/v1/auth/sessions/{other['id']}/").status_code == 204
    assert two.get("/api/v1/auth/me/").status_code == 401
    assert one.post("/api/v1/auth/logout/").status_code == 204
    assert one.get("/api/v1/auth/me/").status_code == 401


def test_expired_session_is_refused(world):
    client = client_for(world.cashier)
    UserSession.objects.update(expires_at=timezone.now())
    assert client.get("/api/v1/auth/me/").status_code == 401


def test_suspending_a_user_ends_their_sessions(world):
    victim = client_for(world.cashier)
    admin = client_for(world.admin)
    response = admin.patch(f"/api/v1/auth/users/{world.cashier.pk}/", {"is_active": False}, format="json")
    assert response.status_code == 200
    assert victim.get("/api/v1/auth/me/").status_code == 401
    own = admin.patch(f"/api/v1/auth/users/{world.admin.pk}/", {"is_active": False}, format="json")
    assert own.status_code == 400


def test_only_admin_manages_users_and_nobody_deletes_them(world):
    payload = {"email": "n@example.com", "full_name": "N", "password": PASSWORD, "role": "Loan Officer"}
    assert client_for(world.officer).post("/api/v1/auth/users/", payload).status_code == 403
    admin = client_for(world.admin)
    assert admin.post("/api/v1/auth/users/", payload).status_code == 201
    assert admin.post("/api/v1/auth/users/", {**payload, "email": "x@example.com", "password": "12345"}).status_code == 400
    assert admin.delete(f"/api/v1/auth/users/{world.cashier.pk}/").status_code == 405
