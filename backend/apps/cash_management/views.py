from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.organization.serializers import BranchSerializer
from common.permissions import ADMIN, APPROVER, CASHIER, HasRolePermission
from common.scoping import BranchScopedMixin, ensure_branch_access

from .models import CashDrawerSession
from .serializers import CashAdjustmentSerializer, CashDrawerSerializer, CloseDrawerSerializer
from .services import adjust_branch_cash, close_drawer_session, open_drawer_session


class CashDrawerViewSet(
    BranchScopedMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    queryset = CashDrawerSession.objects.select_related("branch", "cashier").order_by("-id")
    serializer_class = CashDrawerSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": (ADMIN, APPROVER, CASHIER),
        "retrieve": (ADMIN, APPROVER, CASHIER),
        "create": (ADMIN, CASHIER),
        "close": (ADMIN, CASHIER),
        "adjustments": (ADMIN,),
    }
    filterset_fields = ["branch", "cashier"]

    def create(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        branch = serializer.validated_data["branch"]
        ensure_branch_access(request.user, branch)
        session = open_drawer_session(branch=branch, cashier=request.user)
        return Response(self.get_serializer(session).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=CloseDrawerSerializer, responses=CashDrawerSerializer)
    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        serializer = CloseDrawerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session = close_drawer_session(
            session=self.get_object(), counted=serializer.validated_data["counted_balance"], actor=request.user
        )
        return Response(self.get_serializer(session).data)

    @extend_schema(request=CashAdjustmentSerializer, responses=BranchSerializer)
    @action(detail=False, methods=["post"])
    def adjustments(self, request):
        serializer = CashAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        branch = adjust_branch_cash(**serializer.validated_data, actor=request.user)
        return Response(BranchSerializer(branch).data)
