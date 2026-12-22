from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from common.permissions import ADMIN, CASHIER, FIELD_OFFICER, STAFF_ROLES, HasRolePermission
from common.scoping import BranchScopedMixin, ensure_branch_access

from .models import Repayment
from .serializers import RepaymentCreateSerializer, RepaymentSerializer
from .services import record_repayment


class RepaymentViewSet(
    BranchScopedMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    """Receipts are append-only: they cannot be edited or deleted."""

    queryset = Repayment.objects.select_related("loan", "member", "branch", "collected_by").order_by("-id")
    serializer_class = RepaymentSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": STAFF_ROLES,
        "retrieve": STAFF_ROLES,
        "create": (ADMIN, FIELD_OFFICER, CASHIER),
    }
    filterset_fields = ["loan", "member", "branch", "payment_channel", "collected_by"]
    search_fields = ["receipt_number", "loan__loan_number", "member__full_name"]

    @extend_schema(
        request=RepaymentCreateSerializer,
        responses={201: RepaymentSerializer},
        parameters=[
            OpenApiParameter(
                "Idempotency-Key", str, OpenApiParameter.HEADER, description="Unique per payment; makes retries safe."
            )
        ],
    )
    def create(self, request):
        key = request.headers.get("Idempotency-Key", "").strip()
        if len(key) > 64:
            raise ValidationError({"Idempotency-Key": "Must be at most 64 characters."})
        serializer = RepaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        loan = data.pop("loan")
        ensure_branch_access(request.user, loan.branch)
        repayment = record_repayment(loan_id=loan.pk, actor=request.user, idempotency_key=key or None, **data)
        return Response(RepaymentSerializer(repayment).data, status=status.HTTP_201_CREATED)
