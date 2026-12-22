from rest_framework import viewsets

from apps.audit_logs.models import AuditLog
from common.permissions import HasRolePermission

from .models import Member
from .serializers import MemberSerializer


class MemberViewSet(viewsets.ModelViewSet):
    queryset = Member.objects.select_related("branch").order_by("-id")
    serializer_class = MemberSerializer
    allowed_roles = ("Administrator", "Loan Officer", "Approving Officer", "Field Officer")
    permission_classes = [HasRolePermission]

    def perform_create(self, serializer):
        member = serializer.save(assigned_field_officer=self.request.user)
        AuditLog.record(
            actor=self.request.user,
            action="MEMBER_ONBOARDED_ENCRYPTED",
            entity_type="member",
            entity_id=member.member_code,
        )
