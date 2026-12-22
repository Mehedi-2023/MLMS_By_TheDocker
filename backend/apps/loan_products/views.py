from rest_framework import viewsets

from common.permissions import IsAdministrator

from .models import LoanProduct
from .serializers import LoanProductSerializer


class LoanProductViewSet(viewsets.ModelViewSet):
    queryset = LoanProduct.objects.order_by("id")
    serializer_class = LoanProductSerializer

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAdministrator()]
        return super().get_permissions()
