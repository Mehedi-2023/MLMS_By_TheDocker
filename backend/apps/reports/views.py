import hashlib

from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit_logs.models import AuditLog
from apps.audit_logs.services import record_audit, verify_audit_chain
from apps.loans.models import Loan
from common.permissions import ADMIN, APPROVER, CASHIER, LOAN_OFFICER, STAFF_ROLES, HasRolePermission
from common.scoping import scope_to_branch

from .selectors import portfolio_analytics
from .serializers import AnalyticsSerializer, ComplianceExportSerializer


class PortfolioAnalyticsView(APIView):
    """
    Safe to poll: send the last ETag as If-None-Match and get an empty 304 until something changes.
    Every business change writes an audit row, so the newest audit id identifies the data version.
    """

    permission_classes = [HasRolePermission]
    allowed_roles = STAFF_ROLES

    @extend_schema(responses={200: AnalyticsSerializer, 304: None})
    def get(self, request):
        user = request.user
        newest = AuditLog.objects.order_by("-id").values_list("id", flat=True).first() or 0
        version = f"{newest}:{user.role}:{user.branch_id}:{timezone.localdate()}"
        etag = f'"{hashlib.sha256(version.encode()).hexdigest()[:32]}"'
        headers = {"ETag": etag, "Cache-Control": "private, no-cache"}
        if etag in request.headers.get("If-None-Match", ""):
            return Response(status=status.HTTP_304_NOT_MODIFIED, headers=headers)
        return Response(AnalyticsSerializer(portfolio_analytics(user)).data, headers=headers)


class ComplianceExportView(APIView):
    permission_classes = [HasRolePermission]
    allowed_roles = (ADMIN, APPROVER, LOAN_OFFICER, CASHIER)

    @extend_schema(responses=ComplianceExportSerializer)
    def get(self, request):
        user = request.user
        loans = scope_to_branch(
            Loan.objects.select_related("member", "branch", "product").order_by("-id"), user
        )
        data = ComplianceExportSerializer(
            {
                "generated_at": timezone.now(),
                "generated_by": f"{user.full_name} ({user.role})",
                "analytics": portfolio_analytics(user),
                "loans": loans,
                "audit_integrity": verify_audit_chain(),
            }
        ).data
        record_audit(
            actor=user, action="COMPLIANCE_REPORT_EXPORTED", entity_type="report", entity_id="COMPLIANCE_EXPORT",
            metadata={"rows": len(data["loans"])},
        )
        return Response(data)
