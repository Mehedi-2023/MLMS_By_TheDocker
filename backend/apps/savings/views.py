from rest_framework import viewsets

from .models import SavingsTransaction
from .serializers import SavingsTransactionSerializer


class SavingsViewSet(viewsets.ModelViewSet):
    queryset = SavingsTransaction.objects.select_related("member").order_by("-id")
    serializer_class = SavingsTransactionSerializer
