from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.routers import DefaultRouter
from .models import SavingsTransaction


class SavingsTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavingsTransaction
        fields = "__all__"


class SavingsViewSet(viewsets.ModelViewSet):
    queryset = SavingsTransaction.objects.select_related("member").order_by("-id")
    serializer_class = SavingsTransactionSerializer


router = DefaultRouter()
router.register("", SavingsViewSet, basename="savings")
urlpatterns = [path("", include(router.urls))]
