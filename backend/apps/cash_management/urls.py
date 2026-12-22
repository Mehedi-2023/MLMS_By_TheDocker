from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.routers import DefaultRouter
from .models import CashDrawerSession


class CashDrawerSerializer(serializers.ModelSerializer):
    class Meta:
        model = CashDrawerSession
        fields = "__all__"


class CashDrawerViewSet(viewsets.ModelViewSet):
    queryset = CashDrawerSession.objects.select_related("branch", "cashier").order_by("-id")
    serializer_class = CashDrawerSerializer


router = DefaultRouter()
router.register("", CashDrawerViewSet, basename="cash-drawers")
urlpatterns = [path("", include(router.urls))]
