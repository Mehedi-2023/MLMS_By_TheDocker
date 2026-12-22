from django.db import models

from common.models import TimeStampedModel
from common.utilities import decrypt_pii, encrypt_pii


class Member(TimeStampedModel):
    member_code = models.CharField(max_length=32, unique=True)
    full_name = models.CharField(max_length=160)
    national_id_encrypted = models.TextField()
    phone_encrypted = models.TextField()
    address_encrypted = models.TextField()
    email = models.EmailField()
    occupation = models.CharField(max_length=120)
    monthly_income = models.DecimalField(max_digits=12, decimal_places=2)
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    assigned_field_officer = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True
    )
    kyc_status = models.CharField(max_length=24, default="VERIFIED")
    savings_balance = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    def set_pii(self, national_id: str, phone: str, address: str) -> None:
        self.national_id_encrypted = encrypt_pii(national_id)
        self.phone_encrypted = encrypt_pii(phone)
        self.address_encrypted = encrypt_pii(address)

    def get_decrypted_national_id(self) -> str:
        return decrypt_pii(self.national_id_encrypted)
