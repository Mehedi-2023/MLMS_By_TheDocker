from rest_framework import serializers

from .models import User, UserRole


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
        read_only_fields = ["id", "two_factor_enabled", "last_login", "created_at"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=10)

    class Meta:
        model = User
        fields = ["email", "full_name", "password", "role", "branch"]

    def validate_role(self, value: str) -> str:
        if value == UserRole.ADMINISTRATOR and User.objects.filter(role=UserRole.ADMINISTRATOR).exists():
            raise serializers.ValidationError("Administrator accounts must be provisioned by an existing Admin.")
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data["email"],
            full_name=validated_data["full_name"],
            role=validated_data["role"],
            password=validated_data["password"],
            branch=validated_data.get("branch"),
        )
