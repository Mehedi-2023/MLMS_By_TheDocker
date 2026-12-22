from decimal import Decimal

from django.db import transaction

from apps.accounting.models import Account
from apps.accounting.services import post_journal
from apps.audit_logs.services import record_audit
from apps.cash_management.services import lock_branch, move_cash
from apps.members.models import Member
from common.exceptions import BusinessRuleError

from .models import SavingsTransaction, SavingsType


@transaction.atomic
def record_savings(*, member: Member, tx_type: str, amount: Decimal, actor) -> SavingsTransaction:
    member = Member.objects.select_for_update().get(pk=member.pk)
    branch = lock_branch(member.branch_id)
    is_deposit = tx_type == SavingsType.DEPOSIT
    signed = amount if is_deposit else -amount
    if member.savings_balance + signed < 0:
        raise BusinessRuleError("Withdrawal exceeds the member's savings balance.", code="insufficient_savings")
    member.savings_balance += signed
    member.save(update_fields=["savings_balance", "updated_at"])
    move_cash(branch, signed)
    tx = SavingsTransaction.objects.create(member=member, tx_type=tx_type, amount=amount, recorded_by=actor)
    cash, savings = [(Account.BRANCH_CASH, amount)], [(Account.MEMBER_SAVINGS, amount)]
    post_journal(
        branch=branch,
        actor=actor,
        reference_type="SAVINGS",
        reference_id=str(tx.pk),
        description=f"Savings {tx_type.lower()} for {member.member_code}",
        debits=cash if is_deposit else savings,
        credits=savings if is_deposit else cash,
    )
    record_audit(
        actor=actor, action=f"SAVINGS_{tx_type}", entity_type="member", entity_id=member.member_code,
        metadata={"amount": str(amount), "balance": str(member.savings_balance)},
    )
    return tx
