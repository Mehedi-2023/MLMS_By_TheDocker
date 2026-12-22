import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models


class UserRole(models.TextChoices):
    ADMINISTRATOR = "Administrator", "Administrator"
    LOAN_OFFICER = "Loan Officer", "Loan Officer"
    APPROVING_OFFICER = "Approving Officer", "Approving Officer"
    FIELD_OFFICER = "Field Officer", "Field Officer"
    CASHIER = "Cashier / Collection Staff", "Cashier / Collection Staff"
    BORROWER = "Borrower / Client", "Borrower / Client"


class UserManager(BaseUserManager):
    def create_user(self, email: str, full_name: str, role: str, password: str | None = None, **extra):
        if not email:
            raise ValueError("Users must have an email address")
        user = self.model(email=email.strip().lower(), full_name=full_name, role=role, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, full_name: str, password: str | None = None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self.create_user(email, full_name, UserRole.ADMINISTRATOR, password, **extra)

    def get_by_natural_key(self, email):
        return self.get(email=(email or "").strip().lower())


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
    failed_login_attempts = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    two_factor_enabled = models.BooleanField(default=False)
    two_factor_required = models.BooleanField(default=True)
    totp_secret_encrypted = models.TextField(blank=True, default="")
    # Kept apart so an unfinished setup never replaces a working authenticator.
    pending_totp_secret_encrypted = models.TextField(blank=True, default="")
    # Last accepted time step: a code cannot be used twice.
    last_totp_step = models.PositiveBigIntegerField(default=0)
    backup_code_hashes = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]


class UserSession(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sessions")
    token_hash = models.CharField(max_length=64, unique=True)
    ip_address = models.GenericIPAddressField()
    user_agent = models.CharField(max_length=180, blank=True, default="")
    two_factor_verified = models.BooleanField(default=False)
    expires_at = models.DateTimeField()
    last_seen_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class TwoFactorChallenge(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="+")
    token_hash = models.CharField(max_length=64, unique=True)
    failed_attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
