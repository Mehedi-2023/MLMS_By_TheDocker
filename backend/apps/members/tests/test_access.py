from decimal import Decimal

import pytest

from apps.accounts.models import UserRole
from apps.audit_logs.models import AuditLog
from conftest import client_for, make_active_loan, make_ready_loan, make_user


def test_members_are_masked_and_pii_access_is_audited(world):
    url = f"/api/v1/members/{world.member.pk}/"
    data = client_for(world.officer).get(url).data
    assert data["national_id_masked"].endswith("5678") and "national_id" not in data
    assert "NID-12345678" not in str(data)
    assert client_for(world.officer).get(url + "pii/").data["national_id"] == "NID-12345678"
    assert AuditLog.objects.filter(action="MEMBER_PII_VIEWED", actor=world.officer).count() == 1
    assert client_for(world.cashier).get(url + "pii/").status_code == 403


def test_staff_only_reach_their_own_branch(world):
    loan = make_active_loan(world)
    outsider = client_for(world.outsider)
    for path in ("members", "loans", "loan-applications", "repayments", "accounting/ledger"):
        assert outsider.get(f"/api/v1/{path}/").data["count"] == 0, path
    assert outsider.get(f"/api/v1/members/{world.member.pk}/").status_code == 404
    pay = outsider.post("/api/v1/repayments/", {"loan": loan.pk, "amount": "10"})
    save = outsider.post("/api/v1/savings/", {"member": world.member.pk, "amount": "10"})
    assert (pay.status_code, save.status_code) == (403, 403)
    assert outsider.get("/api/v1/reports/analytics/").data["kpis"]["active_loans"] == 0
    assert [b["code"] for b in outsider.get("/api/v1/organization/").data["results"]] == ["OTHER"]
    ready = make_ready_loan(world, "2000")
    assert outsider.post(f"/api/v1/loans/{ready.pk}/disburse/").status_code == 404


def test_loans_filter_by_several_statuses(world):
    active, ready = make_active_loan(world), make_ready_loan(world, "2000")
    client = client_for(world.field)

    def numbers(query):
        return {row["loan_number"] for row in client.get(f"/api/v1/loans/?{query}").data["results"]}

    assert numbers("status__in=ACTIVE,OVERDUE") == {active.loan_number}
    assert numbers("status__in=ACTIVE,READY_FOR_DISBURSEMENT") == {active.loan_number, ready.loan_number}


@pytest.mark.parametrize(
    "who, method, path, body",
    [
        ("field", "post", "loans/{loan}/disburse/", {}),
        ("officer", "post", "loans/{loan}/disburse/", {}),
        ("officer", "post", "repayments/", {"loan": 1, "amount": "1"}),
        ("cashier", "post", "loan-applications/", {}),
        ("cashier", "post", "members/", {}),
        ("officer", "post", "savings/", {}),
        ("field", "post", "cash/", {}),
        ("cashier", "post", "cash/adjustments/", {}),
        ("cashier", "patch", "organization/{branch}/", {"name": "x"}),
        ("officer", "post", "loan-products/", {}),
        ("cashier", "get", "audit-logs/", None),
        ("approver", "get", "audit-logs/verify/", None),
        ("field", "get", "accounting/statements/", None),
        ("cashier", "post", "notifications/scan-overdue/", {}),
        ("officer", "get", "auth/users/", None),
    ],
)
def test_role_matrix(world, who, method, path, body):
    loan = make_ready_loan(world)
    url = "/api/v1/" + path.format(loan=loan.pk, branch=world.main.pk)
    assert getattr(client_for(getattr(world, who)), method)(url, body, format="json").status_code == 403


def test_member_creation_and_branch_cash_is_read_only(world):
    payload = {
        "full_name": "New", "email": "n@example.com", "occupation": "Baker", "monthly_income": "100",
        "branch": world.main.pk, "national_id": "12345", "phone": "555", "address": "Road", "savings_balance": "999",
    }
    client = client_for(world.field)
    created = client.post("/api/v1/members/", payload, format="json")
    assert created.status_code == 201, created.data
    assert created.data["savings_balance"] == "0.00" and created.data["member_code"].startswith("MEM-")
    assert client.post("/api/v1/members/", {**payload, "branch": world.other.pk}).status_code == 403
    client_for(world.admin).patch(f"/api/v1/organization/{world.main.pk}/", {"cash_drawer_balance": "1"})
    world.main.refresh_from_db()
    assert world.main.cash_drawer_balance == Decimal("200000")


def test_admin_sets_up_branches_and_products_from_nothing(db):
    admin = client_for(make_user(UserRole.ADMINISTRATOR))
    branch = {"code": "BR-1", "name": "First", "region": "R", "address": "A"}
    product = {
        "code": "LP-1", "name": "Basic", "interest_rate_pct": "12", "term_weeks": "50", "min_amount": "1000",
        "max_amount": "5000", "processing_fee_pct": "1.5", "grace_days": "3",
    }
    created = admin.post("/api/v1/organization/", branch, format="json")
    assert created.status_code == 201 and created.data["cash_drawer_balance"] == "0.00"
    assert admin.post("/api/v1/organization/", branch, format="json").status_code == 400
    assert admin.post("/api/v1/loan-products/", {**product, "max_amount": "10"}, format="json").status_code == 400
    product_id = admin.post("/api/v1/loan-products/", product, format="json").data["id"]
    catalog = admin.get("/api/v1/portal/catalog/").data
    assert [b["code"] for b in catalog["branches"]] == ["BR-1"] and len(catalog["products"]) == 1
    admin.patch(f"/api/v1/loan-products/{product_id}/", {"is_active": False}, format="json")
    assert admin.get("/api/v1/portal/catalog/").data["products"] == []
