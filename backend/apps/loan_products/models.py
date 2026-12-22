from decimal import Decimal

from django.db import models

from common.models import TimeStampedModel


class LoanProduct(TimeStampedModel):
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120)
    interest_method = models.CharField(max_length=24, default="FLAT")
    interest_rate_pct = models.DecimalField(max_digits=6, decimal_places=2)
    term_weeks = models.PositiveIntegerField()
    min_amount = models.DecimalField(max_digits=14, decimal_places=2)
    max_amount = models.DecimalField(max_digits=14, decimal_places=2)
    processing_fee_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("1.50"))
    grace_days = models.PositiveIntegerField(default=3)
    is_active = models.BooleanField(default=True)
