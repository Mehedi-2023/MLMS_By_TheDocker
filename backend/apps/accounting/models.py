from django.db import models


class Account(models.TextChoices):
    BRANCH_CASH = "BRANCH_CASH", "Branch cash"
    BANK_CLEARING = "BANK_CLEARING", "Bank and mobile money"
    LOAN_PRINCIPAL_RECEIVABLE = "LOAN_PRINCIPAL_RECEIVABLE", "Loan principal receivable"
    MEMBER_SAVINGS = "MEMBER_SAVINGS", "Member savings"
    BRANCH_CAPITAL = "BRANCH_CAPITAL", "Branch capital"
    INTEREST_INCOME = "INTEREST_INCOME", "Interest income"
    FEE_INCOME = "FEE_INCOME", "Fee income"


class Direction(models.TextChoices):
    DEBIT = "DEBIT", "Debit"
    CREDIT = "CREDIT", "Credit"


class LedgerEntry(models.Model):
    entry_code = models.CharField(max_length=32, unique=True)
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    account_type = models.CharField(max_length=48, choices=Account.choices, db_index=True)
    direction = models.CharField(max_length=8, choices=Direction.choices)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    reference_type = models.CharField(max_length=32)
    reference_id = models.CharField(max_length=48)
    description = models.TextField()
    created_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
