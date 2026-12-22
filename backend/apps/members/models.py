from django.db import models

from common.models import TimeStampedModel
from common.utilities import decrypt_pii, encrypt_pii, mask_identifier


class KycStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    VERIFIED = "VERIFIED", "Verified"
    REJECTED = "REJECTED", "Rejected"


class Member(TimeStampedModel):
    # The borrower login that may see this record. Never matched by email alone.
    user = models.OneToOneField(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="member"
    )
    member_code = models.CharField(max_length=32, unique=True)
    full_name = models.CharField(max_length=160)
    national_id_encrypted = models.TextField()
    national_id_masked = models.CharField(max_length=64, blank=True, default="")
    phone_encrypted = models.TextField()
    phone_masked = models.CharField(max_length=64, blank=True, default="")
    address_encrypted = models.TextField()
    bank_account_encrypted = models.TextField(blank=True, default="")
    email = models.EmailField()
    occupation = models.CharField(max_length=120)
    monthly_income = models.DecimalField(max_digits=12, decimal_places=2)
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    assigned_field_officer = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_members"
    )
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    kyc_status = models.CharField(max_length=24, choices=KycStatus.choices, default=KycStatus.PENDING)
    savings_balance = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    PII_FIELDS = ("national_id", "phone", "address", "bank_account")

    def set_pii(self, **values: str) -> None:
        for name, value in values.items():
            if name not in self.PII_FIELDS:
                raise ValueError(f"Unknown PII field: {name}")
            setattr(self, f"{name}_encrypted", encrypt_pii(value))
            if name in ("national_id", "phone"):
                setattr(self, f"{name}_masked", mask_identifier(value))

    def get_pii(self) -> dict[str, str]:
        return {name: decrypt_pii(getattr(self, f"{name}_encrypted")) for name in self.PII_FIELDS}
