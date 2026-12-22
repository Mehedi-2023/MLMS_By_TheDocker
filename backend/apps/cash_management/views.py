from rest_framework import viewsets

from .models import CashDrawerSession
from .serializers import CashDrawerSerializer


class CashDrawerViewSet(viewsets.ModelViewSet):
    queryset = CashDrawerSession.objects.select_related("branch", "cashier").order_by("-id")
    serializer_class = CashDrawerSerializer
