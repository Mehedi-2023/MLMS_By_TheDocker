from django.db import models

from common.models import TimeStampedModel


class Loan(TimeStampedModel):
    loan_number = models.CharField(max_length=32, unique=True)
    member = models.ForeignKey("members.Member", on_delete=models.PROTECT, related_name="loans")
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    principal_amount = models.DecimalField(max_digits=14, decimal_places=2)
    interest_rate_pct = models.DecimalField(max_digits=6, decimal_places=2)
    interest_amount = models.DecimalField(max_digits=14, decimal_places=2)
    total_payable = models.DecimalField(max_digits=14, decimal_places=2)
    term_weeks = models.PositiveIntegerField()
    weekly_installment = models.DecimalField(max_digits=14, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    outstanding_balance = models.DecimalField(max_digits=14, decimal_places=2)
    status = models.CharField(max_length=32, default="READY_FOR_DISBURSEMENT")
    days_past_due = models.PositiveIntegerField(default=0)
    disbursed_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True
    )
    disbursed_at = models.DateTimeField(null=True, blank=True)


class LoanSchedule(models.Model):
    loan = models.ForeignKey(Loan, on_delete=models.CASCADE, related_name="schedules")
    installment_no = models.PositiveIntegerField()
    due_date = models.DateField()
    principal_due = models.DecimalField(max_digits=14, decimal_places=2)
    interest_due = models.DecimalField(max_digits=14, decimal_places=2)
    total_due = models.DecimalField(max_digits=14, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    status = models.CharField(max_length=16, default="PENDING")
