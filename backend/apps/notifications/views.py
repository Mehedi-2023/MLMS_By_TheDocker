from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import generics, mixins, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit_logs.services import record_audit
from apps.loans.models import Loan, LoanStatus
from common.permissions import ADMIN, APPROVER, FIELD_OFFICER, LOAN_OFFICER, STAFF_ROLES, HasRolePermission
from common.scoping import scope_to_branch

from .models import AlertRule, EmailAlertLog
from .serializers import AlertRuleSerializer, EmailAlertLogSerializer, OverdueScanSerializer
from .services import send_overdue_reminders


class AlertRuleViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    queryset = AlertRule.objects.order_by("id")
    serializer_class = AlertRuleSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {"list": STAFF_ROLES, "partial_update": (ADMIN,)}
    http_method_names = ["get", "patch", "head", "options"]

    @transaction.atomic
    def perform_update(self, serializer):
        rule = serializer.save()
        record_audit(
            actor=self.request.user, action="ALERT_RULE_UPDATED", entity_type="alert_rule", entity_id=rule.rule_code,
            metadata={"is_enabled": rule.is_enabled, "threshold_value": str(rule.threshold_value)},
        )


class EmailAlertLogListView(generics.ListAPIView):
    """Contains names and email addresses from every branch, so access is limited."""

    queryset = EmailAlertLog.objects.order_by("-id")
    serializer_class = EmailAlertLogSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = (ADMIN, APPROVER)
    filterset_fields = ["rule_code", "delivery_status", "reference"]


class OverdueAlertScanView(APIView):
    permission_classes = [HasRolePermission]
    allowed_roles = (ADMIN, LOAN_OFFICER, FIELD_OFFICER)

    @extend_schema(request=None, responses=OverdueScanSerializer)
    def post(self, request):
        loans = scope_to_branch(Loan.objects.filter(status=LoanStatus.OVERDUE), request.user)
        return Response(send_overdue_reminders(loans=loans, actor=request.user))
