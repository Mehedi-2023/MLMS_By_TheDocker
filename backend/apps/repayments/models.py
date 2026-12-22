from django.db import models


class PaymentChannel(models.TextChoices):
    FIELD_CASH = "FIELD_CASH", "Field cash collection"
    MOBILE_MONEY = "MOBILE_MONEY", "Mobile money transfer"
    BANK_TRANSFER = "BANK_TRANSFER", "Branch bank deposit"


class Repayment(models.Model):
    receipt_number = models.CharField(max_length=32, unique=True)
    loan = models.ForeignKey("loans.Loan", on_delete=models.PROTECT, related_name="repayments")
    member = models.ForeignKey("members.Member", on_delete=models.PROTECT)
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    principal_component = models.DecimalField(max_digits=14, decimal_places=2)
    interest_component = models.DecimalField(max_digits=14, decimal_places=2)
    payment_channel = models.CharField(max_length=32, choices=PaymentChannel.choices, default=PaymentChannel.FIELD_CASH)
    collected_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True)
    notes = models.TextField(blank=True, default="")
    # Lets a client retry safely without posting the same payment twice.
    idempotency_key = models.CharField(max_length=64, null=True, blank=True, unique=True)
    collected_at = models.DateTimeField(auto_now_add=True)
