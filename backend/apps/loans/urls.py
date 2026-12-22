from decimal import Decimal
from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.views import APIView
from common.permissions import HasRolePermission
from .calculations import calculate_flat_loan_quote
from .models import Loan
from .services import disburse_loan_atomic


class LoanSerializer(serializers.ModelSerializer):
    class Meta:
        model = Loan
        fields = "__all__"


class LoanQuoteView(APIView):
    def post(self, request):
        quote = calculate_flat_loan_quote(
            Decimal(str(request.data["principal_amount"])),
            Decimal(str(request.data["interest_rate_pct"])),
            int(request.data["term_weeks"]),
        )
        return Response({k: str(v) if isinstance(v, Decimal) else v for k, v in quote.items()})


class LoanViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Loan.objects.select_related("member", "branch").order_by("-id")
    serializer_class = LoanSerializer

    @action(
        detail=True,
        methods=["post"],
        permission_classes=[HasRolePermission],
    )
    def disburse(self, request, pk=None):
        if request.user.role not in ("Administrator", "Cashier / Collection Staff"):
            return Response({"error": "Cashier or Administrator role required."}, status=403)
        loan = disburse_loan_atomic(int(pk), request.user)
        return Response({"loan_number": loan.loan_number, "status": loan.status})


router = DefaultRouter()
router.register("", LoanViewSet, basename="loans")
urlpatterns = [
    path("quote/", LoanQuoteView.as_view(), name="loan_quote"),
    path("", include(router.urls)),
]
