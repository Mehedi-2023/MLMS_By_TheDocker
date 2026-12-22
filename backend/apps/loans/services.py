from datetime import date, timedelta
from decimal import ROUND_DOWN, ROUND_HALF_UP, Decimal

from django.db import transaction
from django.utils import timezone

from apps.accounting.models import Account
from apps.accounting.services import post_journal
from apps.audit_logs.services import record_audit
from apps.cash_management.services import lock_branch, move_cash
from apps.notifications.services import RuleCode, notify_administrators
from common.exceptions import ConflictError

from .models import OPEN_STATUSES, InstallmentStatus, Loan, LoanSchedule, LoanStatus

CENT = Decimal("0.01")


def build_schedule(loan: Loan, start: date) -> list[LoanSchedule]:
    """Equal weekly installments; the last one absorbs the rounding remainder."""
    weeks = Decimal(loan.term_weeks)
    principal_step = (loan.principal_amount / weeks).quantize(CENT, rounding=ROUND_DOWN)
    interest_step = (loan.interest_amount / weeks).quantize(CENT, rounding=ROUND_DOWN)
    schedule = []
    for number in range(1, loan.term_weeks + 1):
        principal, interest = principal_step, interest_step
        if number == loan.term_weeks:
            principal = loan.principal_amount - principal_step * (number - 1)
            interest = loan.interest_amount - interest_step * (number - 1)
        schedule.append(
            LoanSchedule(
                loan=loan,
                installment_no=number,
                due_date=start + timedelta(weeks=number),
                principal_due=principal,
                interest_due=interest,
                total_due=principal + interest,
            )
        )
    return schedule


@transaction.atomic
def disburse_loan(*, loan_id: int, actor) -> Loan:
    loan = Loan.objects.select_for_update().get(pk=loan_id)
    if loan.status != LoanStatus.READY:
        raise ConflictError("Loan is not staged for disbursement.")
    branch = lock_branch(loan.branch_id)

    # The processing fee is collected in cash at the counter, so the drawer falls by the net amount.
    move_cash(branch, loan.processing_fee - loan.principal_amount)

    schedule = build_schedule(loan, timezone.localdate())
    LoanSchedule.objects.bulk_create(schedule)
    loan.status = LoanStatus.ACTIVE
    loan.disbursed_by = actor
    loan.disbursed_at = timezone.now()
    loan.next_due_date = schedule[0].due_date
    loan.save()

    post_journal(
        branch=branch,
        actor=actor,
        reference_type="LOAN_DISBURSEMENT",
        reference_id=loan.loan_number,
        description=f"Disbursement of {loan.loan_number}",
        debits=[(Account.LOAN_PRINCIPAL_RECEIVABLE, loan.principal_amount)],
        credits=[(Account.BRANCH_CASH, loan.principal_amount)],
    )
    post_journal(
        branch=branch,
        actor=actor,
        reference_type="PROCESSING_FEE",
        reference_id=loan.loan_number,
        description=f"Processing fee on {loan.loan_number}",
        debits=[(Account.BRANCH_CASH, loan.processing_fee)],
        credits=[(Account.FEE_INCOME, loan.processing_fee)],
    )
    notify_administrators(
        RuleCode.LARGE_DISBURSEMENT,
        value=loan.principal_amount,
        subject=f"High-value disbursement: {loan.loan_number}",
        body=f"{actor.email} disbursed {loan.principal_amount:,} for {loan.loan_number}.",
        actor=actor,
        reference=loan.loan_number,
    )
    record_audit(
        actor=actor, action="LOAN_DISBURSED", entity_type="loan", entity_id=loan.loan_number,
        metadata={"principal": str(loan.principal_amount), "processing_fee": str(loan.processing_fee)},
    )
    return loan


def refresh_arrears(loan: Loan, today: date | None = None) -> bool:
    """Recalculate overdue state of a locked, open loan. Returns True if the loan changed. Does not save it."""
    today = today or timezone.localdate()
    grace = timedelta(days=loan.product.grace_days if loan.product else 0)
    unpaid = loan.schedules.exclude(status=InstallmentStatus.PAID)
    unpaid.filter(due_date__lt=today - grace).update(status=InstallmentStatus.OVERDUE)
    oldest = unpaid.order_by("installment_no").first()
    before = (loan.status, loan.days_past_due, loan.next_due_date)
    loan.next_due_date = oldest.due_date if oldest else None
    if oldest and oldest.status == InstallmentStatus.OVERDUE:
        loan.status, loan.days_past_due = LoanStatus.OVERDUE, (today - oldest.due_date).days
    else:
        loan.status, loan.days_past_due = LoanStatus.ACTIVE, 0
    return before != (loan.status, loan.days_past_due, loan.next_due_date)


def update_overdue_loans(today: date | None = None) -> int:
    """Daily job. Each loan has its own transaction so collections are not blocked."""
    changed = 0
    for loan_id in list(Loan.objects.filter(status__in=OPEN_STATUSES).values_list("pk", flat=True)):
        with transaction.atomic():
            loan = Loan.objects.select_for_update().get(pk=loan_id)
            if loan.status in OPEN_STATUSES and refresh_arrears(loan, today):
                loan.save(update_fields=["status", "days_past_due", "next_due_date", "updated_at"])
                changed += 1
    return changed


def interest_earned(loan: Loan, paid: Decimal) -> Decimal:
    """Interest included in the first `paid` amount; reaches exactly interest_amount when fully paid."""
    if not loan.total_payable:
        return Decimal("0.00")
    return (loan.interest_amount * paid / loan.total_payable).quantize(CENT, rounding=ROUND_HALF_UP)
