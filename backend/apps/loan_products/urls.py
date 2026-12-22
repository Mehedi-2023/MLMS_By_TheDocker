from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.routers import DefaultRouter
from common.permissions import IsAdministrator
from .models import LoanProduct


class LoanProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoanProduct
        fields = "__all__"


class LoanProductViewSet(viewsets.ModelViewSet):
    queryset = LoanProduct.objects.order_by("id")
    serializer_class = LoanProductSerializer

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAdministrator()]
        return super().get_permissions()


router = DefaultRouter()
router.register("", LoanProductViewSet, basename="loan-products")
urlpatterns = [path("", include(router.urls))]
