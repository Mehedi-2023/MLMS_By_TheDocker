from drf_spectacular.utils import extend_schema
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import ADMIN, CASHIER, STAFF_ROLES, HasRolePermission
from common.scoping import BranchScopedMixin

from .calculations import calculate_flat_loan_quote
from .models import Loan
from .serializers import LoanScheduleSerializer, LoanSerializer, QuoteRequestSerializer, QuoteSerializer
from .services import disburse_loan


class LoanQuoteView(APIView):
    """Pure calculation, also used by the public website."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_scope = "public"

    @extend_schema(request=QuoteRequestSerializer, responses=QuoteSerializer)
    def post(self, request):
        serializer = QuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(QuoteSerializer(calculate_flat_loan_quote(**serializer.validated_data)).data)


class LoanViewSet(BranchScopedMixin, viewsets.ReadOnlyModelViewSet):
    queryset = Loan.objects.select_related("member", "branch", "product", "field_officer").order_by("-id")
    serializer_class = LoanSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": STAFF_ROLES,
        "retrieve": STAFF_ROLES,
        "schedule": STAFF_ROLES,
        "disburse": (ADMIN, CASHIER),
    }
    filterset_fields = {
        "status": ["exact", "in"],
        "branch": ["exact"],
        "member": ["exact"],
        "field_officer": ["exact"],
    }
    search_fields = ["loan_number", "member__full_name", "member__member_code"]

    @extend_schema(responses=LoanScheduleSerializer(many=True))
    @action(detail=True, methods=["get"], pagination_class=None, filter_backends=[])
    def schedule(self, request, pk=None):
        return Response(LoanScheduleSerializer(self.get_object().schedules.all(), many=True).data)

    @extend_schema(request=None, responses=LoanSerializer)
    @action(detail=True, methods=["post"])
    def disburse(self, request, pk=None):
        loan = disburse_loan(loan_id=self.get_object().pk, actor=request.user)
        return Response(LoanSerializer(loan).data)
