from django.db import models

from common.models import TimeStampedModel


class LoanApplication(TimeStampedModel):
    application_number = models.CharField(max_length=32, unique=True)
    member = models.ForeignKey("members.Member", on_delete=models.PROTECT)
    product = models.ForeignKey("loan_products.LoanProduct", on_delete=models.PROTECT)
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    requested_amount = models.DecimalField(max_digits=14, decimal_places=2)
    purpose = models.TextField()
    status = models.CharField(max_length=24, default="PENDING_REVIEW")
    risk_grade = models.CharField(max_length=16, default="LOW")
    submitted_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, related_name="+")
    reviewed_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    reviewed_at = models.DateTimeField(null=True, blank=True)
