from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.accounting.models import Account
from apps.accounting.services import post_journal
from apps.audit_logs.services import record_audit
from apps.organization.models import Branch
from common.exceptions import ConflictError, InsufficientBranchCashException

from .models import CashDrawerSession


def lock_branch(branch_id: int) -> Branch:
    return Branch.objects.select_for_update().get(pk=branch_id)


def move_cash(branch: Branch, amount: Decimal) -> None:
    """Change the drawer of a branch already locked with lock_branch()."""
    if branch.cash_drawer_balance + amount < 0:
        raise InsufficientBranchCashException()
    branch.cash_drawer_balance += amount
    branch.save(update_fields=["cash_drawer_balance", "updated_at"])


@transaction.atomic
def adjust_branch_cash(*, branch: Branch, amount: Decimal, reason: str, actor) -> Branch:
    """Capital paid into (positive) or taken out of (negative) a branch drawer."""
    branch = lock_branch(branch.pk)
    move_cash(branch, amount)
    cash, capital = [(Account.BRANCH_CASH, abs(amount))], [(Account.BRANCH_CAPITAL, abs(amount))]
    post_journal(
        branch=branch,
        actor=actor,
        reference_type="CASH_ADJUSTMENT",
        reference_id=branch.code,
        description=reason,
        debits=cash if amount > 0 else capital,
        credits=capital if amount > 0 else cash,
    )
    record_audit(
        actor=actor, action="BRANCH_CASH_ADJUSTED", entity_type="branch", entity_id=branch.code,
        metadata={"amount": str(amount), "reason": reason},
    )
    return branch


@transaction.atomic
def open_drawer_session(*, branch: Branch, cashier) -> CashDrawerSession:
    branch = lock_branch(branch.pk)
    if CashDrawerSession.objects.filter(branch=branch, closed_at__isnull=True).exists():
        raise ConflictError("This branch already has an open cash drawer session.")
    session = CashDrawerSession.objects.create(
        branch=branch, cashier=cashier, opening_balance=branch.cash_drawer_balance
    )
    record_audit(
        actor=cashier, action="CASH_DRAWER_OPENED", entity_type="cash_drawer_session", entity_id=session.pk,
        metadata={"opening_balance": str(session.opening_balance)},
    )
    return session


@transaction.atomic
def close_drawer_session(*, session: CashDrawerSession, counted: Decimal, actor) -> CashDrawerSession:
    branch = lock_branch(session.branch_id)
    session = CashDrawerSession.objects.select_for_update().get(pk=session.pk)
    if session.closed_at:
        raise ConflictError("This cash drawer session is already closed.")
    session.expected_balance = branch.cash_drawer_balance
    session.closing_balance = counted
    session.closed_at = timezone.now()
    session.save()
    record_audit(
        actor=actor, action="CASH_DRAWER_CLOSED", entity_type="cash_drawer_session", entity_id=session.pk,
        metadata={
            "expected": str(session.expected_balance),
            "counted": str(counted),
            "variance": str(counted - session.expected_balance),
        },
    )
    return session
