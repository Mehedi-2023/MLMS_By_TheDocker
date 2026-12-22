from django.db import models

from common.models import TimeStampedModel


class ApplicationStatus(models.TextChoices):
    PENDING_REVIEW = "PENDING_REVIEW", "Pending review"
    APPROVED = "APPROVED", "Approved"
    REJECTED = "REJECTED", "Rejected"


class RiskGrade(models.TextChoices):
    LOW = "LOW", "Low"
    MEDIUM = "MEDIUM", "Medium"
    HIGH = "HIGH", "High"


class LoanApplication(TimeStampedModel):
    application_number = models.CharField(max_length=32, unique=True)
    member = models.ForeignKey("members.Member", on_delete=models.PROTECT)
    product = models.ForeignKey("loan_products.LoanProduct", on_delete=models.PROTECT)
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    requested_amount = models.DecimalField(max_digits=14, decimal_places=2)
    purpose = models.TextField()
    status = models.CharField(max_length=24, choices=ApplicationStatus.choices, default=ApplicationStatus.PENDING_REVIEW)
    risk_grade = models.CharField(max_length=16, choices=RiskGrade.choices, default=RiskGrade.LOW)
    submitted_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, related_name="+")
    reviewed_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    review_notes = models.TextField(blank=True, default="")
    reviewed_at = models.DateTimeField(null=True, blank=True)
