from django.db import models


class LedgerEntry(models.Model):
    entry_code = models.CharField(max_length=32, unique=True)
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    account_type = models.CharField(max_length=48)
    direction = models.CharField(max_length=8)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    reference_type = models.CharField(max_length=32)
    reference_id = models.CharField(max_length=48)
    description = models.TextField()
    created_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
