from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import ADMIN, APPROVER, CASHIER, LOAN_OFFICER, HasRolePermission
from common.scoping import BranchScopedMixin

from .models import LedgerEntry
from .selectors import financial_statements
from .serializers import FinancialStatementsSerializer, LedgerEntrySerializer

FINANCE_ROLES = (ADMIN, APPROVER, LOAN_OFFICER, CASHIER)


class FinancialStatementsView(APIView):
    permission_classes = [HasRolePermission]
    allowed_roles = FINANCE_ROLES

    @extend_schema(responses=FinancialStatementsSerializer)
    def get(self, request):
        return Response(FinancialStatementsSerializer(financial_statements(request.user)).data)


class LedgerEntryListView(BranchScopedMixin, generics.ListAPIView):
    queryset = LedgerEntry.objects.select_related("branch", "created_by").order_by("-id")
    serializer_class = LedgerEntrySerializer
    permission_classes = [HasRolePermission]
    allowed_roles = FINANCE_ROLES
    filterset_fields = ["account_type", "direction", "reference_type", "reference_id", "branch"]
