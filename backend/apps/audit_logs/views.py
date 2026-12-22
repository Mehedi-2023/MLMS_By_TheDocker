from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import ADMIN, APPROVER, HasRolePermission

from .models import AuditLog
from .serializers import AuditLogSerializer, AuditVerificationSerializer
from .services import record_audit, verify_audit_chain


class AuditLogListView(generics.ListAPIView):
    queryset = AuditLog.objects.order_by("-id")
    serializer_class = AuditLogSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = (ADMIN, APPROVER)
    filterset_fields = {
        "action": ["exact", "icontains"],
        "entity_type": ["exact"],
        "entity_id": ["exact"],
        "created_at": ["gte", "lte"],
    }
    search_fields = ["action", "actor_email", "entity_id"]


class AuditLogVerifyView(APIView):
    permission_classes = [HasRolePermission]
    allowed_roles = (ADMIN,)

    @extend_schema(responses=AuditVerificationSerializer)
    def get(self, request):
        result = verify_audit_chain()
        record_audit(
            actor=request.user,
            action="AUDIT_CHAIN_VERIFIED",
            entity_type="audit_logs",
            entity_id=result["total_entries"],
            metadata=result,
        )
        return Response(result)
