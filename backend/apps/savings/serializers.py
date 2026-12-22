from decimal import Decimal

from rest_framework import serializers

from .models import SavingsTransaction


class SavingsTransactionSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))

    class Meta:
        model = SavingsTransaction
        fields = "__all__"
        read_only_fields = ["recorded_by", "created_at"]
