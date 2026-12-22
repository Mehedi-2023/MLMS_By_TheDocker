from rest_framework import serializers

from apps.organization.models import Branch

from .models import CashDrawerSession


class CashDrawerSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    cashier_name = serializers.CharField(source="cashier.full_name", read_only=True)
    variance = serializers.SerializerMethodField()

    class Meta:
        model = CashDrawerSession
        fields = "__all__"
        read_only_fields = [
            "cashier", "opening_balance", "closing_balance", "expected_balance", "opened_at", "closed_at",
        ]

    def get_variance(self, obj) -> str | None:
        if obj.closing_balance is None or obj.expected_balance is None:
            return None
        return str(obj.closing_balance - obj.expected_balance)


class CloseDrawerSerializer(serializers.Serializer):
    counted_balance = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=0)


class CashAdjustmentSerializer(serializers.Serializer):
    branch = serializers.PrimaryKeyRelatedField(queryset=Branch.objects.all())
    amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    reason = serializers.CharField(max_length=255)

    def validate_amount(self, value):
        if value == 0:
            raise serializers.ValidationError("Amount cannot be zero.")
        return value
