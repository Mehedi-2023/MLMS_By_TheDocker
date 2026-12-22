import hashlib
import json
from django.urls import path
from rest_framework import serializers, generics
from rest_framework.response import Response
from rest_framework.views import APIView
from common.permissions import IsAdministrator, IsApprovingOfficerOrAdmin
from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = "__all__"


class AuditLogListView(generics.ListAPIView):
    queryset = AuditLog.objects.order_by("-id")
    serializer_class = AuditLogSerializer
    permission_classes = [IsApprovingOfficerOrAdmin]


class AuditLogVerifyView(APIView):
    permission_classes = [IsAdministrator]

    def get(self, request):
        rows = AuditLog.objects.order_by("id")
        expected_prev = "GENESIS_00000000000000000000000000000000"
        for row in rows:
            if row.prev_hash != expected_prev:
                return Response({"valid": False, "broken_at_id": row.id})
            payload = json.dumps(row.metadata_json or {}, sort_keys=True)
            canonical = f"{row.prev_hash}|{row.actor_email}|{row.action}|{row.entity_type}|{row.entity_id}|{payload}"
            if hashlib.sha256(canonical.encode("utf-8")).hexdigest() != row.integrity_hash:
                return Response({"valid": False, "broken_at_id": row.id})
            expected_prev = row.integrity_hash
        return Response({"valid": True, "total_entries": rows.count()})


urlpatterns = [
    path("", AuditLogListView.as_view(), name="audit_log_list"),
    path("verify/", AuditLogVerifyView.as_view(), name="audit_log_verify"),
]
