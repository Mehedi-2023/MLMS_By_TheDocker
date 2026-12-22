from decimal import Decimal

from django.db import transaction

from common.numbering import create_numbered

from .models import Direction, LedgerEntry

ZERO = Decimal("0.00")


@transaction.atomic
def post_journal(*, branch, actor, reference_type: str, reference_id: str, description: str, debits, credits) -> None:
    """Post one balanced transaction. `debits` and `credits` are lists of (account, amount)."""
    debits = [(account, amount) for account, amount in debits if amount]
    credits = [(account, amount) for account, amount in credits if amount]
    if any(amount < ZERO for _, amount in debits + credits):
        raise ValueError("Ledger amounts must be positive.")
    if sum(a for _, a in debits) != sum(a for _, a in credits):
        raise ValueError(f"Unbalanced journal for {reference_type} {reference_id}.")
    for direction, lines in ((Direction.DEBIT, debits), (Direction.CREDIT, credits)):
        for account, amount in lines:
            create_numbered(
                LedgerEntry,
                "entry_code",
                "LDG",
                branch=branch,
                account_type=account,
                direction=direction,
                amount=amount,
                reference_type=reference_type,
                reference_id=reference_id,
                description=description,
                created_by=actor,
            )
