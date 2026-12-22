from django.db import models


class SavingsType(models.TextChoices):
    DEPOSIT = "DEPOSIT", "Deposit"
    WITHDRAWAL = "WITHDRAWAL", "Withdrawal"


class SavingsTransaction(models.Model):
    member = models.ForeignKey("members.Member", on_delete=models.PROTECT)
    tx_type = models.CharField(max_length=16, choices=SavingsType.choices, default=SavingsType.DEPOSIT)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    recorded_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
