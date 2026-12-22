from rest_framework import viewsets

from common.audit import AuditedWritesMixin
from common.permissions import ADMIN, STAFF_ROLES, HasRolePermission
from common.scoping import scope_to_branch

from .models import Branch
from .serializers import BranchSerializer


class BranchViewSet(AuditedWritesMixin, viewsets.ModelViewSet):
    queryset = Branch.objects.order_by("id")
    serializer_class = BranchSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": STAFF_ROLES,
        "retrieve": STAFF_ROLES,
        "create": (ADMIN,),
        "update": (ADMIN,),
        "partial_update": (ADMIN,),
    }
    http_method_names = ["get", "post", "put", "patch", "head", "options"]
    audit_entity = "branch"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Branch.objects.none()
        return scope_to_branch(super().get_queryset(), self.request.user, "pk")
