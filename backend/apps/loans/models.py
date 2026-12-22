from django.db import models

from common.models import TimeStampedModel


class LoanStatus(models.TextChoices):
    READY = "READY_FOR_DISBURSEMENT", "Ready for disbursement"
    ACTIVE = "ACTIVE", "Active"
    OVERDUE = "OVERDUE", "Overdue"
    CLOSED = "CLOSED", "Closed"


OPEN_STATUSES = (LoanStatus.ACTIVE, LoanStatus.OVERDUE)


class InstallmentStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    OVERDUE = "OVERDUE", "Overdue"
    PAID = "PAID", "Paid"


class Loan(TimeStampedModel):
    loan_number = models.CharField(max_length=32, unique=True)
    application = models.OneToOneField(
        "loan_applications.LoanApplication", on_delete=models.PROTECT, null=True, blank=True, related_name="loan"
    )
    product = models.ForeignKey("loan_products.LoanProduct", on_delete=models.PROTECT, null=True)
    member = models.ForeignKey("members.Member", on_delete=models.PROTECT, related_name="loans")
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    principal_amount = models.DecimalField(max_digits=14, decimal_places=2)
    interest_rate_pct = models.DecimalField(max_digits=6, decimal_places=2)
    interest_amount = models.DecimalField(max_digits=14, decimal_places=2)
    processing_fee = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total_payable = models.DecimalField(max_digits=14, decimal_places=2)
    term_weeks = models.PositiveIntegerField()
    weekly_installment = models.DecimalField(max_digits=14, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    outstanding_balance = models.DecimalField(max_digits=14, decimal_places=2)
    status = models.CharField(max_length=32, choices=LoanStatus.choices, default=LoanStatus.READY, db_index=True)
    days_past_due = models.PositiveIntegerField(default=0)
    next_due_date = models.DateField(null=True, blank=True)
    field_officer = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_loans"
    )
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
    status = models.CharField(max_length=16, choices=InstallmentStatus.choices, default=InstallmentStatus.PENDING)

    class Meta:
        ordering = ["installment_no"]
        constraints = [
            models.UniqueConstraint(fields=["loan", "installment_no"], name="unique_loan_installment"),
        ]
