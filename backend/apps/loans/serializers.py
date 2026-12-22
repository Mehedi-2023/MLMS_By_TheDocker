from decimal import Decimal

from rest_framework import serializers

from .models import Loan, LoanSchedule


class LoanSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    member_code = serializers.CharField(source="member.member_code", read_only=True)
    phone_masked = serializers.CharField(source="member.phone_masked", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    field_officer_name = serializers.CharField(source="field_officer.full_name", read_only=True, default=None)

    class Meta:
        model = Loan
        fields = "__all__"


class LoanScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoanSchedule
        exclude = ["loan"]


class QuoteRequestSerializer(serializers.Serializer):
    principal_amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))
    interest_rate_pct = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=0)
    term_weeks = serializers.IntegerField(min_value=1, max_value=520)
    processing_fee_pct = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=0, max_value=100, default=Decimal("1.50")
    )


class QuoteSerializer(serializers.Serializer):
    principal_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    interest_rate_pct = serializers.DecimalField(max_digits=6, decimal_places=2)
    term_weeks = serializers.IntegerField()
    interest_amount = serializers.DecimalField(max_digits=16, decimal_places=2)
    processing_fee = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_payable = serializers.DecimalField(max_digits=16, decimal_places=2)
    weekly_installment = serializers.DecimalField(max_digits=16, decimal_places=2)
