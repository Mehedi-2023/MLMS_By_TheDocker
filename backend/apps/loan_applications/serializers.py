from decimal import Decimal

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.loan_products.models import LoanProduct
from apps.loan_products.serializers import LoanProductSerializer
from apps.loans.serializers import LoanSerializer, QuoteSerializer
from apps.members.models import Member
from apps.organization.models import Branch
from apps.organization.serializers import PublicBranchSerializer

from .models import LoanApplication
from .services import quote_for


class LoanApplicationSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    member_code = serializers.CharField(source="member.member_code", read_only=True)
    member_kyc_status = serializers.CharField(source="member.kyc_status", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    submitted_by_name = serializers.CharField(source="submitted_by.full_name", read_only=True, default=None)
    reviewed_by_name = serializers.CharField(source="reviewed_by.full_name", read_only=True, default=None)
    requested_amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))
    quote = serializers.SerializerMethodField()

    class Meta:
        model = LoanApplication
        fields = "__all__"
        read_only_fields = [
            "application_number", "branch", "status", "submitted_by", "reviewed_by", "review_notes", "reviewed_at",
        ]

    @extend_schema_field(QuoteSerializer)
    def get_quote(self, obj):
        return QuoteSerializer(quote_for(obj)).data


class ApproveSerializer(serializers.Serializer):
    review_notes = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class RejectSerializer(serializers.Serializer):
    review_notes = serializers.CharField(max_length=1000)


class BorrowerApplicationSerializer(serializers.Serializer):
    product = serializers.PrimaryKeyRelatedField(queryset=LoanProduct.objects.filter(is_active=True))
    requested_amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))
    purpose = serializers.CharField(max_length=2000)
    # Needed for the first application only.
    branch = serializers.PrimaryKeyRelatedField(queryset=Branch.objects.all(), required=False, default=None)
    national_id = serializers.CharField(max_length=64, required=False, write_only=True)
    phone = serializers.CharField(max_length=32, required=False, write_only=True)
    address = serializers.CharField(max_length=500, required=False, write_only=True)
    occupation = serializers.CharField(max_length=120, required=False, default="Not provided")
    monthly_income = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=0, required=False, default=Decimal("0")
    )


class BorrowerMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Member
        fields = [
            "member_code", "full_name", "national_id_masked", "phone_masked", "occupation",
            "monthly_income", "kyc_status", "savings_balance",
        ]


class BorrowerApplicationListSerializer(LoanApplicationSerializer):
    class Meta:
        model = LoanApplication
        # Staff names, notes and the internal risk grade stay internal.
        fields = [
            "id", "application_number", "product", "product_name", "branch_name", "requested_amount",
            "purpose", "status", "reviewed_at", "created_at", "quote",
        ]


class BorrowerLoanSerializer(LoanSerializer):
    class Meta(LoanSerializer.Meta):
        fields = [
            "id", "loan_number", "product_name", "branch_name", "principal_amount", "interest_rate_pct",
            "interest_amount", "processing_fee", "total_payable", "term_weeks", "weekly_installment",
            "paid_amount", "outstanding_balance", "status", "days_past_due", "disbursed_at", "next_due_date",
        ]


class BorrowerOverviewSerializer(serializers.Serializer):
    member = BorrowerMemberSerializer(allow_null=True)
    applications = BorrowerApplicationListSerializer(many=True)
    loans = BorrowerLoanSerializer(many=True)


class CatalogSerializer(serializers.Serializer):
    products = LoanProductSerializer(many=True)
    branches = PublicBranchSerializer(many=True)
