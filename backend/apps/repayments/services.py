from decimal import Decimal

from django.db import transaction

from apps.accounting.models import Account
from apps.accounting.services import post_journal
from apps.audit_logs.services import record_audit
from apps.cash_management.services import lock_branch, move_cash
from apps.loans.models import OPEN_STATUSES, InstallmentStatus, Loan, LoanStatus
from apps.loans.services import interest_earned, refresh_arrears
from common.exceptions import BusinessRuleError, ConflictError
from common.numbering import create_numbered

from .models import PaymentChannel, Repayment


@transaction.atomic
def record_repayment(
    *, loan_id: int, amount: Decimal, payment_channel: str, actor, notes: str = "", idempotency_key: str | None = None
) -> Repayment:
    loan = Loan.objects.select_for_update().get(pk=loan_id)

    # Checked under the loan lock, so two identical requests cannot both pass.
    if idempotency_key:
        existing = Repayment.objects.filter(idempotency_key=idempotency_key).first()
        if existing:
            if (existing.loan_id, existing.amount) != (loan.pk, amount):
                raise ConflictError("This idempotency key was already used for a different payment.")
            return existing

    if loan.status not in OPEN_STATUSES:
        raise BusinessRuleError("Repayments can only be posted to active or overdue loans.")
    if amount <= 0:
        raise BusinessRuleError("Payment amount must be greater than zero.")
    if amount > loan.outstanding_balance:
        raise BusinessRuleError("Payment amount exceeds the remaining outstanding balance.")

    branch = lock_branch(loan.branch_id)
    interest = interest_earned(loan, loan.paid_amount + amount) - interest_earned(loan, loan.paid_amount)
    principal = amount - interest

    _allocate_to_installments(loan, amount)
    loan.paid_amount += amount
    loan.outstanding_balance = loan.total_payable - loan.paid_amount
    if loan.outstanding_balance == 0:
        loan.status, loan.days_past_due, loan.next_due_date = LoanStatus.CLOSED, 0, None
    else:
        refresh_arrears(loan)
    loan.save()

    repayment = create_numbered(
        Repayment,
        "receipt_number",
        "RCP",
        loan=loan,
        member_id=loan.member_id,
        branch=branch,
        amount=amount,
        principal_component=principal,
        interest_component=interest,
        payment_channel=payment_channel,
        collected_by=actor,
        notes=notes,
        idempotency_key=idempotency_key or None,
    )

    # Only physical cash reaches the drawer; other channels settle through the bank.
    if payment_channel == PaymentChannel.FIELD_CASH:
        move_cash(branch, amount)
        received_in = Account.BRANCH_CASH
    else:
        received_in = Account.BANK_CLEARING
    post_journal(
        branch=branch,
        actor=actor,
        reference_type="REPAYMENT",
        reference_id=repayment.receipt_number,
        description=f"Repayment {repayment.receipt_number} on {loan.loan_number}",
        debits=[(received_in, amount)],
        credits=[(Account.LOAN_PRINCIPAL_RECEIVABLE, principal), (Account.INTEREST_INCOME, interest)],
    )
    record_audit(
        actor=actor, action="REPAYMENT_RECORDED", entity_type="repayment", entity_id=repayment.receipt_number,
        metadata={
            "loan_number": loan.loan_number,
            "amount": str(amount),
            "channel": payment_channel,
            "outstanding": str(loan.outstanding_balance),
        },
    )
    return repayment


def _allocate_to_installments(loan: Loan, amount: Decimal) -> None:
    remaining = amount
    for item in loan.schedules.exclude(status=InstallmentStatus.PAID).order_by("installment_no"):
        applied = min(remaining, item.total_due - item.paid_amount)
        item.paid_amount += applied
        if item.paid_amount == item.total_due:
            item.status = InstallmentStatus.PAID
        item.save(update_fields=["paid_amount", "status"])
        remaining -= applied
        if remaining == 0:
            return
    raise ConflictError("The loan schedule does not match its balance. Contact an Administrator.")
