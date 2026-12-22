from decimal import Decimal

from apps.accounting.selectors import financial_statements
from conftest import client_for


def test_savings_update_balance_cash_and_books(world):
    cashier = client_for(world.cashier)
    body = {"member": world.member.pk, "amount": "500.00"}
    assert cashier.post("/api/v1/savings/", {**body, "tx_type": "DEPOSIT"}).status_code == 201
    assert cashier.post("/api/v1/savings/", {**body, "tx_type": "WITHDRAWAL", "amount": "200"}).status_code == 201
    too_much = cashier.post("/api/v1/savings/", {**body, "tx_type": "WITHDRAWAL", "amount": "300.01"})
    assert too_much.data["code"] == "insufficient_savings"
    assert client_for(world.field).post("/api/v1/savings/", {**body, "tx_type": "WITHDRAWAL"}).status_code == 403
    world.member.refresh_from_db()
    world.main.refresh_from_db()
    assert world.member.savings_balance == Decimal("300")
    assert world.main.cash_drawer_balance == Decimal("200300")
    statements = financial_statements(world.admin)
    assert statements["is_balanced"] and statements["balance_sheet"]["member_savings"] == Decimal("300")


def test_cash_drawer_session(world):
    cashier = client_for(world.cashier)
    opened = cashier.post("/api/v1/cash/", {"branch": world.main.pk, "opening_balance": "1"})
    assert opened.data["opening_balance"] == "200000.00"
    assert cashier.post("/api/v1/cash/", {"branch": world.main.pk}).status_code == 409
    url = f"/api/v1/cash/{opened.data['id']}/close/"
    assert cashier.post(url, {"counted_balance": "199990"}).data["variance"] == "-10.00"
    assert cashier.post(url, {"counted_balance": "1"}).status_code == 409


def test_admin_can_fund_a_branch(world):
    admin = client_for(world.admin)
    url = "/api/v1/cash/adjustments/"
    ok = admin.post(url, {"branch": world.other.pk, "amount": "1000", "reason": "Capital"})
    assert ok.data["cash_drawer_balance"] == "1000.00"
    assert admin.post(url, {"branch": world.other.pk, "amount": "-1000.01", "reason": "x"}).status_code == 400
    assert financial_statements(world.admin)["is_balanced"]
