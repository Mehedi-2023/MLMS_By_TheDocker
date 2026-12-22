from datetime import timedelta

import pytest
from django.core import mail
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole, UserSession
from conftest import PASSWORD, client_for, make_user

LOGIN = "/api/v1/auth/login/"


def login(email, password=PASSWORD):
    return APIClient().post(LOGIN, {"email": email, "password": password}, format="json")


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


def test_registration_works_before_any_branch_exists(db):
    response = APIClient().post(
        "/api/v1/auth/register/",
        {"email": "first@example.com", "full_name": "First", "password": PASSWORD, "branch": None},
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["user"]["branch"] is None
    assert login("first@example.com").data["token"]


def test_borrower_token_cannot_reach_staff_endpoints(world):
    client = client_for(make_user(UserRole.BORROWER))
    for path in ("members", "loans", "repayments", "savings", "reports/analytics", "audit-logs", "organization",
                 "loan-applications", "accounting/statements", "cash", "auth/users", "notifications/alerts"):
        assert client.get(f"/api/v1/{path}/").status_code == 403, path


@pytest.mark.parametrize("role", ["admin", "officer", "approver", "field", "cashier"])
def test_staff_sign_in_with_email_and_password_only(world, role):
    user = getattr(world, role)
    response = login(user.email.upper())
    assert response.status_code == 200
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['token']}")
    assert client.get("/api/v1/loans/").status_code == client_for(user).get("/api/v1/loans/").status_code
    assert client.get("/api/v1/reports/analytics/").status_code == 200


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


def test_admin_can_move_staff_to_a_branch(world):
    user = make_user(UserRole.LOAN_OFFICER, None, email="nobranch@example.com")
    url = f"/api/v1/auth/users/{user.pk}/"
    assert client_for(world.officer).patch(url, {"branch": world.main.pk}, format="json").status_code == 403
    response = client_for(world.admin).patch(url, {"branch": world.main.pk}, format="json")
    assert response.status_code == 200
    user.refresh_from_db()
    assert user.branch_id == world.main.pk


def test_only_admin_manages_users_and_nobody_deletes_them(world):
    payload = {"email": "n@example.com", "full_name": "N", "password": PASSWORD, "role": "Loan Officer"}
    assert client_for(world.officer).post("/api/v1/auth/users/", payload).status_code == 403
    admin = client_for(world.admin)
    assert admin.post("/api/v1/auth/users/", payload).status_code == 201
    assert admin.post("/api/v1/auth/users/", {**payload, "email": "x@example.com", "password": "12345"}).status_code == 400
    assert admin.delete(f"/api/v1/auth/users/{world.cashier.pk}/").status_code == 405


def test_website_stays_signed_in_with_a_protected_cookie(world):
    web = APIClient(HTTP_X_REQUESTED_WITH="MeridianWeb")
    session = "/api/v1/auth/session/"
    assert web.get(session).data == {"user": None}
    cookie = web.post(LOGIN, {"email": world.admin.email, "password": PASSWORD}, format="json").cookies["mlms_session"]
    assert cookie["httponly"] and cookie["samesite"] == "Strict" and cookie["path"] == "/api/"
    assert web.get(session).data["user"]["email"] == world.admin.email

    # A browser on another site sends the cookie but not the header, so it can change nothing.
    url = f"/api/v1/organization/{world.main.pk}/"
    refused = web.patch(url, {"name": "Hacked"}, format="json", HTTP_X_REQUESTED_WITH="")
    assert refused.status_code == 403 and refused.data["code"] == "csrf_failed"
    assert web.patch(url, {"name": "Renamed"}, format="json").status_code == 200

    old_token = cookie.value
    signed_out = web.post("/api/v1/auth/logout/")
    assert signed_out.status_code == 204 and signed_out.cookies["mlms_session"].value == ""
    web.cookies["mlms_session"] = old_token
    assert web.get("/api/v1/members/").status_code == 401
    assert web.get(session).data == {"user": None}


def test_sign_in_from_another_site_sets_no_cookie(world):
    assert "mlms_session" not in login(world.cashier.email).cookies


def test_staff_and_customers_have_separate_sign_in_pages(world):
    customer = make_user(UserRole.BORROWER)

    def attempt(user, account_type, password=PASSWORD):
        web = APIClient(HTTP_X_REQUESTED_WITH="MeridianWeb")
        data = {"email": user.email, "password": password, "account_type": account_type}
        return web.post(LOGIN, data, format="json")

    assert attempt(world.admin, "staff").status_code == 200
    assert attempt(customer, "customer").status_code == 200
    sessions = UserSession.objects.count()
    for user, wrong_page in ((world.admin, "customer"), (customer, "staff")):
        refused = attempt(user, wrong_page)
        assert refused.status_code == 403 and refused.data["code"] == "wrong_sign_in_page"
        assert "mlms_session" not in refused.cookies
        # Without the right password the page does not reveal what kind of account it is.
        assert attempt(user, wrong_page, "wrong").data["error"] == "Invalid email or password."
    assert UserSession.objects.count() == sessions
