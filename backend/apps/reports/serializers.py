from rest_framework import serializers

from apps.audit_logs.serializers import AuditVerificationSerializer
from apps.loans.models import Loan
from apps.repayments.serializers import RepaymentSerializer


def _money():
    return serializers.DecimalField(max_digits=18, decimal_places=2)


class KpiSerializer(serializers.Serializer):
    total_members = serializers.IntegerField()
    total_savings = _money()
    active_loans = serializers.IntegerField()
    overdue_loans = serializers.IntegerField()
    pending_applications = serializers.IntegerField()
    ready_for_disbursement = serializers.IntegerField()
    total_disbursed_principal = _money()
    active_outstanding = _money()
    total_collected = _money()
    par_amount = _money()
    par_ratio_pct = _money()
    collection_rate_pct = _money()
    interest_income = _money()
    fee_income = _money()


class BranchBreakdownSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    code = serializers.CharField()
    name = serializers.CharField()
    region = serializers.CharField()
    cash_drawer_balance = _money()
    member_count = serializers.IntegerField()
    outstanding_portfolio = _money()
    collected_total = _money()


class ChannelTotalSerializer(serializers.Serializer):
    payment_channel = serializers.CharField()
    count = serializers.IntegerField()
    total = _money()


class WeeklyTrendSerializer(serializers.Serializer):
    week_ending = serializers.DateField()
    disbursed = _money()
    collected = _money()


class AnalyticsSerializer(serializers.Serializer):
    generated_at = serializers.DateTimeField()
    kpis = KpiSerializer()
    branch_breakdown = BranchBreakdownSerializer(many=True)
    repayment_by_channel = ChannelTotalSerializer(many=True)
    weekly_trend = WeeklyTrendSerializer(many=True)
    recent_repayments = RepaymentSerializer(many=True)


class ComplianceLoanSerializer(serializers.ModelSerializer):
    member_code = serializers.CharField(source="member.member_code")
    member_name = serializers.CharField(source="member.full_name")
    kyc_status = serializers.CharField(source="member.kyc_status")
    branch_name = serializers.CharField(source="branch.name")
    product_name = serializers.CharField(source="product.name", default=None)

    class Meta:
        model = Loan
        fields = [
            "loan_number", "member_code", "member_name", "kyc_status", "branch_name", "product_name",
            "principal_amount", "interest_amount", "total_payable", "paid_amount", "outstanding_balance",
            "status", "days_past_due", "disbursed_at",
        ]


class ComplianceExportSerializer(serializers.Serializer):
    generated_at = serializers.DateTimeField()
    generated_by = serializers.CharField()
    analytics = AnalyticsSerializer()
    loans = ComplianceLoanSerializer(many=True)
    audit_integrity = AuditVerificationSerializer()
