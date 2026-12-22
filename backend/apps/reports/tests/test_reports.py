from datetime import timedelta

from django.core import mail

from apps.loans.services import update_overdue_loans
from conftest import client_for, make_active_loan


def test_analytics_and_etag(world):
    client = client_for(world.cashier)
    loan = make_active_loan(world)
    client.post("/api/v1/repayments/", {"loan": loan.pk, "amount": "1120"})
    url = "/api/v1/reports/analytics/"
    first = client.get(url)
    assert first.data["kpis"]["active_outstanding"] == "54880.00"
    assert first.data["branch_breakdown"][0]["member_count"] == 1
    assert first.data["weekly_trend"][-1]["collected"] == "1120.00"
    assert client.get(url, headers={"If-None-Match": first["ETag"]}).status_code == 304
    client.post("/api/v1/repayments/", {"loan": loan.pk, "amount": "1120"})
    assert client.get(url, headers={"If-None-Match": first["ETag"]}).status_code == 200


def test_compliance_export(world):
    make_active_loan(world)
    data = client_for(world.approver).get("/api/v1/reports/compliance-export/").data
    assert len(data["loans"]) == 1 and data["audit_integrity"]["valid"]


def test_overdue_reminder_is_sent_once_a_day(world, django_capture_on_commit_callbacks):
    loan = make_active_loan(world)
    update_overdue_loans(loan.schedules.first().due_date + timedelta(days=10))
    client = client_for(world.officer)
    url = "/api/v1/notifications/scan-overdue/"
    with django_capture_on_commit_callbacks(execute=True):
        assert client.post(url).data == {"scanned": 1, "queued": 1}
        assert client.post(url).data == {"scanned": 1, "queued": 0}
    assert [m.to for m in mail.outbox] == [[world.member.email]]


def test_health(client, db):
    assert client.get("/api/health/").json() == {"status": "ok"}
