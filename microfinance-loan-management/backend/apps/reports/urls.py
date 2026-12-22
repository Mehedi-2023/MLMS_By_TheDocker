from django.db.models import Count, Sum
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.audit_logs.models import AuditLog
from apps.loans.models import Loan
from apps.members.models import Member


class PortfolioAnalyticsView(APIView):
    def get(self, request):
        active_out = Loan.objects.filter(status__in=["ACTIVE", "OVERDUE"]).aggregate(s=Sum("outstanding_balance"))["s"] or 0
        par_amount = Loan.objects.filter(status="OVERDUE").aggregate(s=Sum("outstanding_balance"))["s"] or 0
        collected = Loan.objects.aggregate(s=Sum("paid_amount"))["s"] or 0
        members_count = Member.objects.count()
        return Response({
            "total_members": members_count,
            "active_outstanding": str(active_out),
            "par_amount": str(par_amount),
            "total_collected": str(collected),
        })


class ComplianceExportView(APIView):
    def get(self, request):
        loans = list(
            Loan.objects.select_related("member", "branch").values(
                "loan_number", "member__member_code", "branch__name", "principal_amount", "outstanding_balance", "status", "days_past_due"
            )
        )
        AuditLog.record(
            actor=request.user,
            action="COMPLIANCE_REPORT_EXPORTED",
            entity_type="report",
            entity_id="REGULATORY_EXPORT",
            metadata={"rows": len(loans)},
        )
        return Response({"loans": loans})


urlpatterns = [
    path("analytics/", PortfolioAnalyticsView.as_view(), name="portfolio_analytics"),
    path("compliance-export/", ComplianceExportView.as_view(), name="compliance_export"),
]
