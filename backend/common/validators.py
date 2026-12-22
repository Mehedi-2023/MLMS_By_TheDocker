from decimal import Decimal

from django.core.exceptions import ValidationError


def validate_positive_decimal(value: Decimal) -> None:
    if value is None or value <= Decimal("0.00"):
        raise ValidationError("Amount must be greater than zero.")
