from decimal import Decimal
from django.urls import include, path
from rest_framework import serializers, status, viewsets
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from common.permissions import IsFieldOrCashierStaff
from .models import Repayment
from .services import record_repayment_atomic


class RepaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Repayment
        fields = "__all__"


class RepaymentViewSet(viewsets.ModelViewSet):
    queryset = Repayment.objects.select_related("loan", "member", "branch").order_by("-id")
    serializer_class = RepaymentSerializer
    permission_classes = [IsFieldOrCashierStaff]

    def create(self, request, *args, **kwargs):
        loan = record_repayment_atomic(
            int(request.data["loan_id"]),
            Decimal(str(request.data["amount"])),
            str(request.data.get("payment_channel", "FIELD_CASH")),
            request.user,
        )
        return Response({"loan_number": loan.loan_number, "outstanding_balance": str(loan.outstanding_balance)}, status=status.HTTP_201_CREATED)


router = DefaultRouter()
router.register("", RepaymentViewSet, basename="repayments")
urlpatterns = [path("", include(router.urls))]
