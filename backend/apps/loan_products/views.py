from rest_framework import viewsets

from common.audit import AuditedWritesMixin
from common.permissions import ADMIN, STAFF_ROLES, HasRolePermission

from .models import LoanProduct
from .serializers import LoanProductSerializer


class LoanProductViewSet(AuditedWritesMixin, viewsets.ModelViewSet):
    """Products are deactivated with is_active, not deleted."""

    queryset = LoanProduct.objects.order_by("id")
    serializer_class = LoanProductSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": STAFF_ROLES,
        "retrieve": STAFF_ROLES,
        "create": (ADMIN,),
        "update": (ADMIN,),
        "partial_update": (ADMIN,),
    }
    http_method_names = ["get", "post", "put", "patch", "head", "options"]
    filterset_fields = ["is_active"]
    audit_entity = "loan_product"
