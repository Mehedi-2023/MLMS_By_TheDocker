from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import connection
from django.db.models import Sum
from django.utils import timezone

from apps.accounting.models import Direction, LedgerEntry
from apps.accounting.selectors import financial_statements
from apps.audit_logs.services import verify_audit_chain
from apps.loans.models import Loan, LoanSchedule
from apps.loans.services import disburse_loan, update_overdue_loans
from apps.repayments.models import Repayment
from apps.repayments.services import record_repayment
from common.exceptions import BusinessRuleError, ConflictError, InsufficientBranchCashException
from conftest import build_world, client_for, make_active_loan, make_ready_loan

D = Decimal


def assert_books_balance(world):
    totals = {
        r["direction"]: r["s"]
        for r in LedgerEntry.objects.order_by().values("direction").annotate(s=Sum("amount"))
    }
    assert totals[Direction.DEBIT] == totals[Direction.CREDIT]
    statements = financial_statements(world.admin)
    assert statements["is_balanced"]
    world.main.refresh_from_db()
    assert statements["balance_sheet"]["branch_cash"] == world.main.cash_drawer_balance
    return statements


def pay(world, loan, amount, **extra):
    return record_repayment(
        loan_id=loan.pk, amount=D(amount), actor=world.cashier, **{"payment_channel": "FIELD_CASH", **extra}
    )


def test_disbursement_posts_schedule_cash_and_ledger(world):
    loan = make_active_loan(world)
    assert loan.schedules.count() == 50
    sums = loan.schedules.aggregate(p=Sum("principal_due"), i=Sum("interest_due"))
    assert (sums["p"], sums["i"]) == (D("50000"), D("6000"))
    world.main.refresh_from_db()
    assert world.main.cash_drawer_balance == D("200000") - D("50000") + D("750")
    assert_books_balance(world)
    with pytest.raises(ConflictError):
        disburse_loan(loan_id=loan.pk, actor=world.cashier)


def test_disbursement_refused_without_cash_changes_nothing(world):
    loan = make_ready_loan(world)
    world.main.cash_drawer_balance = D("100")
    world.main.save()
    with pytest.raises(InsufficientBranchCashException):
        disburse_loan(loan_id=loan.pk, actor=world.cashier)
    loan.refresh_from_db()
    assert loan.status == "READY_FOR_DISBURSEMENT" and not LoanSchedule.objects.exists()


def test_repayment_is_fully_recorded(world):
    loan = make_active_loan(world)
    response = client_for(world.field).post(
        "/api/v1/repayments/", {"loan": loan.pk, "amount": "1500.00", "notes": "Week 1"}, format="json"
    )
    assert response.status_code == 201, response.data
    receipt = Repayment.objects.get()
    assert receipt.principal_component + receipt.interest_component == D("1500")
    assert LedgerEntry.objects.filter(reference_id=receipt.receipt_number).count() == 3
    first, second = loan.schedules.all()[:2]
    assert (first.status, first.paid_amount) == ("PAID", D("1120"))
    assert (second.status, second.paid_amount) == ("PENDING", D("380"))
    loan.refresh_from_db()
    assert loan.outstanding_balance == D("54500") and loan.next_due_date == second.due_date
    assert_books_balance(world)


def test_uneven_payments_close_the_loan_to_the_cent(world):
    loan = make_active_loan(world, "33333.33")
    while True:
        loan.refresh_from_db()
        if loan.status == "CLOSED":
            break
        pay(world, loan, min(D("1777.77"), loan.outstanding_balance))
    sums = loan.repayments.aggregate(p=Sum("principal_component"), i=Sum("interest_component"))
    assert (sums["p"], sums["i"]) == (loan.principal_amount, loan.interest_amount)
    assert loan.outstanding_balance == 0 and not loan.schedules.exclude(status="PAID").exists()
    assert assert_books_balance(world)["balance_sheet"]["loan_receivables"] == 0
    with pytest.raises(BusinessRuleError):
        pay(world, loan, "1")


def test_non_cash_payment_does_not_touch_the_drawer(world):
    loan = make_active_loan(world)
    world.main.refresh_from_db()
    before = world.main.cash_drawer_balance
    pay(world, loan, "1120", payment_channel="MOBILE_MONEY")
    statements = assert_books_balance(world)
    assert world.main.cash_drawer_balance == before
    assert statements["balance_sheet"]["bank_and_mobile_money"] == D("1120")


@pytest.mark.parametrize("amount", ["0", "-5", "56000.01", "1.005", "NaN", "abc"])
def test_invalid_amounts_are_refused(world, amount):
    loan = make_active_loan(world)
    response = client_for(world.cashier).post("/api/v1/repayments/", {"loan": loan.pk, "amount": amount})
    assert response.status_code == 400 and response.data["error"]
    assert not Repayment.objects.exists()


def test_undisbursed_loan_cannot_be_repaid(world):
    with pytest.raises(BusinessRuleError):
        pay(world, make_ready_loan(world), "100")


def test_idempotency_key_prevents_double_posting(world):
    loan = make_active_loan(world)
    client = client_for(world.cashier)

    def post(amount):
        return client.post(
            "/api/v1/repayments/", {"loan": loan.pk, "amount": amount}, headers={"Idempotency-Key": "abc"}
        )

    assert post("1120").data["receipt_number"] == post("1120").data["receipt_number"]
    assert post("1121").status_code == 409
    assert Repayment.objects.count() == 1


def test_receipts_cannot_be_changed(world):
    loan = make_active_loan(world)
    receipt = pay(world, loan, "1120")
    client = client_for(world.admin)
    for method in (client.put, client.patch, client.delete):
        assert method(f"/api/v1/repayments/{receipt.pk}/").status_code == 405


def test_overdue_job_respects_grace_and_recovers_after_payment(world):
    loan = make_active_loan(world)
    due = loan.schedules.first().due_date
    assert update_overdue_loans(due + timedelta(days=3)) == 0
    assert update_overdue_loans(due + timedelta(days=4)) == 1
    loan.refresh_from_db()
    assert (loan.status, loan.days_past_due) == ("OVERDUE", 4)
    statements = financial_statements(world.admin)
    assert statements["is_balanced"] and statements["income_statement"]["loan_loss_provision"] == D("14000")
    pay(world, loan, "1120")
    loan.refresh_from_db()
    assert (loan.status, loan.days_past_due) == ("ACTIVE", 0)
    assert timezone.localdate() < loan.next_due_date


@pytest.mark.django_db(transaction=True)
def test_concurrent_payments_are_serialised():
    world = build_world()
    loan = make_active_loan(world)

    def work(index):
        try:
            # Eight payments of 10,000 against 56,000: only five can fit.
            pay(world, loan, "10000", idempotency_key=f"k{index}")
            return "ok"
        except BusinessRuleError:
            return "refused"
        finally:
            connection.close()

    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(work, range(8)))
    assert (results.count("ok"), results.count("refused")) == (5, 3)
    fresh = Loan.objects.get(pk=loan.pk)
    assert fresh.outstanding_balance == D("6000") and Repayment.objects.count() == 5
    assert verify_audit_chain()["valid"]
    assert_books_balance(world)
