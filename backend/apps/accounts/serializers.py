from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from apps.organization.models import Branch
from common.permissions import STAFF_ROLES

from .models import User, UserSession


class UserSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "branch",
            "branch_name",
            "is_active",
            "two_factor_enabled",
            "two_factor_required",
            "last_login",
            "created_at",
        ]
        read_only_fields = fields


def _unique_email(value: str) -> str:
    value = value.strip().lower()
    if User.objects.filter(email=value).exists():
        raise serializers.ValidationError("An account with this email already exists.")
    return value


class RegisterSerializer(serializers.Serializer):
    """Public sign-up creates borrowers only. Staff accounts are created by an Administrator."""

    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    branch = serializers.PrimaryKeyRelatedField(queryset=Branch.objects.all(), required=False, default=None)

    def validate_email(self, value):
        return _unique_email(value)

    def validate(self, attrs):
        validate_password(attrs["password"], User(email=attrs["email"], full_name=attrs["full_name"]))
        return attrs


class StaffCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    role = serializers.ChoiceField(choices=STAFF_ROLES)

    class Meta:
        model = User
        fields = ["email", "full_name", "password", "role", "branch", "two_factor_required"]
        extra_kwargs = {"email": {"validators": []}}

    def validate_email(self, value):
        return _unique_email(value)

    def validate(self, attrs):
        validate_password(attrs["password"], User(email=attrs["email"], full_name=attrs["full_name"]))
        return attrs


class StaffUpdateSerializer(serializers.ModelSerializer):
    new_password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)
    role = serializers.ChoiceField(choices=STAFF_ROLES, required=False)

    class Meta:
        model = User
        fields = ["full_name", "role", "branch", "is_active", "two_factor_required", "new_password"]

    def validate_new_password(self, value):
        validate_password(value, self.instance)
        return value


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class ChallengeSerializer(serializers.Serializer):
    challenge_token = serializers.CharField(max_length=128)
    code = serializers.CharField(max_length=32)


class PasswordConfirmSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class CodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=6)


class SessionTokenSerializer(serializers.Serializer):
    requires_2fa = serializers.BooleanField()
    challenge_token = serializers.CharField(required=False)
    token = serializers.CharField(required=False)
    expires_at = serializers.DateTimeField(required=False)
    user = UserSerializer(required=False)


class TwoFactorSetupSerializer(serializers.Serializer):
    secret = serializers.CharField()
    otpauth_uri = serializers.CharField()


class BackupCodesSerializer(serializers.Serializer):
    backup_codes = serializers.ListField(child=serializers.CharField())


class UserSessionSerializer(serializers.ModelSerializer):
    is_current = serializers.SerializerMethodField()

    class Meta:
        model = UserSession
        fields = [
            "id",
            "ip_address",
            "user_agent",
            "two_factor_verified",
            "expires_at",
            "last_seen_at",
            "created_at",
            "is_current",
        ]

    def get_is_current(self, obj) -> bool:
        return obj.pk == self.context["request"].auth.pk
