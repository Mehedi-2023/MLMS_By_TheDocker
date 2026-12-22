from rest_framework import mixins, viewsets
from rest_framework.exceptions import PermissionDenied

from common.permissions import ADMIN, CASHIER, FIELD_OFFICER, STAFF_ROLES, HasRolePermission
from common.scoping import BranchScopedMixin, ensure_branch_access

from .models import SavingsTransaction, SavingsType
from .serializers import SavingsTransactionSerializer
from .services import record_savings


class SavingsViewSet(
    BranchScopedMixin,
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Append-only: mistakes are corrected with an opposite transaction."""

    queryset = SavingsTransaction.objects.select_related("member").order_by("-id")
    serializer_class = SavingsTransactionSerializer
    branch_field = "member__branch"
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": STAFF_ROLES,
        "retrieve": STAFF_ROLES,
        "create": (ADMIN, CASHIER, FIELD_OFFICER),
    }
    filterset_fields = ["member", "tx_type"]

    def perform_create(self, serializer):
        data = serializer.validated_data
        ensure_branch_access(self.request.user, data["member"].branch)
        tx_type = data.get("tx_type", SavingsType.DEPOSIT)
        if tx_type == SavingsType.WITHDRAWAL and self.request.user.role == FIELD_OFFICER:
            raise PermissionDenied("Withdrawals must be handled by a cashier.")
        serializer.instance = record_savings(
            member=data["member"], tx_type=tx_type, amount=data["amount"], actor=self.request.user
        )
