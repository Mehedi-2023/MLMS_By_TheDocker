from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.audit_logs.models import AuditLog
from common.exceptions import InsufficientBranchCashException


@transaction.atomic
def disburse_loan_atomic(loan_id: int, actor) -> object:
    from apps.loans.models import Loan, LoanSchedule
    from apps.organization.models import Branch

    loan = Loan.objects.select_for_update().get(pk=loan_id)
    branch = Branch.objects.select_for_update().get(pk=loan.branch_id)

    if loan.status != "READY_FOR_DISBURSEMENT":
        raise ValueError("Loan is not staged for disbursement.")
    if branch.cash_drawer_balance < loan.principal_amount:
        raise InsufficientBranchCashException()

    now = timezone.now()
    loan.status = "ACTIVE"
    loan.disbursed_by = actor
    loan.disbursed_at = now
    loan.save(update_fields=["status", "disbursed_by", "disbursed_at"])

    branch.cash_drawer_balance -= loan.principal_amount
    branch.save(update_fields=["cash_drawer_balance"])

    base_principal = (loan.principal_amount / Decimal(loan.term_weeks)).quantize(Decimal("0.01"))
    base_interest = (loan.interest_amount / Decimal(loan.term_weeks)).quantize(Decimal("0.01"))
    rem_p = loan.principal_amount
    rem_i = loan.interest_amount

    schedules = []
    for idx in range(1, loan.term_weeks + 1):
        p_due = rem_p if idx == loan.term_weeks else base_principal
        i_due = rem_i if idx == loan.term_weeks else base_interest
        rem_p -= p_due
        rem_i -= i_due
        schedules.append(
            LoanSchedule(
                loan=loan,
                installment_no=idx,
                due_date=(now + timedelta(weeks=idx)).date(),
                principal_due=p_due,
                interest_due=i_due,
                total_due=p_due + i_due,
            )
        )
    LoanSchedule.objects.bulk_create(schedules)

    AuditLog.record(
        actor=actor,
        action="LOAN_DISBURSED",
        entity_type="loan",
        entity_id=loan.loan_number,
        metadata={"principal": str(loan.principal_amount)},
    )
    return loan
