from decimal import Decimal

from apps.loans.calculations import calculate_flat_loan_quote


def test_flat_rate_loan_calculation_matches_spec():
    quote = calculate_flat_loan_quote(
        principal_amount=Decimal("50000"),
        interest_rate_pct=Decimal("12"),
        term_weeks=50,
    )
    assert quote["interest_amount"] == Decimal("6000.00")
    assert quote["total_payable"] == Decimal("56000.00")
    assert quote["weekly_installment"] == Decimal("1120.00")
