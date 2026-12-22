from decimal import ROUND_HALF_UP, Decimal


def calculate_flat_loan_quote(
    principal_amount: Decimal,
    interest_rate_pct: Decimal,
    term_weeks: int,
    processing_fee_pct: Decimal = Decimal("1.50"),
) -> dict[str, Decimal | int]:
    """
    Exact flat-rate calculation using Python Decimal (never float).
    Verified: Principal=50,000, Rate=12%, Term=50w -> Interest=6,000, Total=56,000, Weekly=1,120.
    """
    quant = Decimal("0.01")
    interest_amount = ((principal_amount * interest_rate_pct) / Decimal("100")).quantize(
        quant, rounding=ROUND_HALF_UP
    )
    processing_fee = ((principal_amount * processing_fee_pct) / Decimal("100")).quantize(
        quant, rounding=ROUND_HALF_UP
    )
    total_payable = (principal_amount + interest_amount).quantize(quant, rounding=ROUND_HALF_UP)
    weekly_installment = (total_payable / Decimal(term_weeks)).quantize(
        quant, rounding=ROUND_HALF_UP
    )

    return {
        "principal_amount": principal_amount.quantize(quant),
        "interest_rate_pct": interest_rate_pct.quantize(quant),
        "term_weeks": term_weeks,
        "interest_amount": interest_amount,
        "processing_fee": processing_fee,
        "total_payable": total_payable,
        "weekly_installment": weekly_installment,
    }
