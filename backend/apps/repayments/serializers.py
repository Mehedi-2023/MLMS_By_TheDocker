from decimal import Decimal

from rest_framework import serializers

from apps.loans.models import Loan

from .models import PaymentChannel, Repayment


class RepaymentSerializer(serializers.ModelSerializer):
    loan_number = serializers.CharField(source="loan.loan_number", read_only=True)
    loan_status = serializers.CharField(source="loan.status", read_only=True)
    outstanding_balance = serializers.DecimalField(
        source="loan.outstanding_balance", max_digits=14, decimal_places=2, read_only=True
    )
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    member_code = serializers.CharField(source="member.member_code", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    collector_name = serializers.CharField(source="collected_by.full_name", read_only=True, default=None)
    collector_role = serializers.CharField(source="collected_by.role", read_only=True, default=None)

    class Meta:
        model = Repayment
        exclude = ["idempotency_key"]


class RepaymentCreateSerializer(serializers.Serializer):
    loan = serializers.PrimaryKeyRelatedField(queryset=Loan.objects.select_related("branch"))
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))
    payment_channel = serializers.ChoiceField(choices=PaymentChannel.choices, default=PaymentChannel.FIELD_CASH)
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
