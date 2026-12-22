import pyotp
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

from common.utilities import decrypt_pii, encrypt_pii


class UserRole(models.TextChoices):
    ADMINISTRATOR = "Administrator", "Administrator"
    LOAN_OFFICER = "Loan Officer", "Loan Officer"
    APPROVING_OFFICER = "Approving Officer", "Approving Officer"
    FIELD_OFFICER = "Field Officer", "Field Officer"
    CASHIER = "Cashier / Collection Staff", "Cashier / Collection Staff"


class UserManager(BaseUserManager):
    def create_user(self, email: str, full_name: str, role: str, password: str | None = None, **extra):
        if not email:
            raise ValueError("Users must have an email address")
        user = self.model(
            email=self.normalize_email(email),
            full_name=full_name,
            role=role,
            **extra,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, full_name: str, password: str | None = None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self.create_user(email, full_name, UserRole.ADMINISTRATOR, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150)
    role = models.CharField(max_length=40, choices=UserRole.choices)
    branch = models.ForeignKey(
        "organization.Branch",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="staff_members",
    )
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    two_factor_enabled = models.BooleanField(default=False)
    two_factor_required = models.BooleanField(default=True)
    totp_secret_encrypted = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    def enroll_totp(self) -> tuple[str, str]:
        secret = pyotp.random_base32()
        self.totp_secret_encrypted = encrypt_pii(secret)
        self.save(update_fields=["totp_secret_encrypted"])
        uri = pyotp.totp.TOTP(secret).provisioning_uri(name=self.email, issuer_name="Meridian MLMS")
        return secret, uri

    def verify_totp(self, code: str) -> bool:
        if not self.totp_secret_encrypted:
            return False
        secret = decrypt_pii(self.totp_secret_encrypted)
        return pyotp.TOTP(secret).verify(code, valid_window=1)
