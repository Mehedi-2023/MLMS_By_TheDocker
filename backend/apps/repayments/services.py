from decimal import Decimal

from django.db import transaction

from apps.audit_logs.models import AuditLog


@transaction.atomic
def record_repayment_atomic(loan_id: int, amount: Decimal, channel: str, actor):
    from apps.loans.models import Loan
    from apps.organization.models import Branch

    loan = Loan.objects.select_for_update().get(pk=loan_id)
    branch = Branch.objects.select_for_update().get(pk=loan.branch_id)
    if amount <= Decimal("0.00") or amount > loan.outstanding_balance:
        raise ValueError("Invalid repayment amount.")

    loan.paid_amount += amount
    loan.outstanding_balance -= amount
    if loan.outstanding_balance <= Decimal("0.00"):
        loan.outstanding_balance = Decimal("0.00")
        loan.status = "CLOSED"
    loan.save(update_fields=["paid_amount", "outstanding_balance", "status"])

    branch.cash_drawer_balance += amount
    branch.save(update_fields=["cash_drawer_balance"])

    AuditLog.record(
        actor=actor,
        action="REPAYMENT_RECORDED",
        entity_type="loan",
        entity_id=loan.loan_number,
        metadata={"amount": str(amount), "channel": channel},
    )
    return loan
