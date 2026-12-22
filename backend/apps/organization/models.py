from django.db import models

from common.models import TimeStampedModel


class Branch(TimeStampedModel):
    code = models.CharField(max_length=24, unique=True)
    name = models.CharField(max_length=120)
    region = models.CharField(max_length=80)
    address = models.TextField()
    cash_drawer_balance = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    def __str__(self) -> str:
        return f"{self.code} - {self.name}"
