from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.routers import DefaultRouter
from common.permissions import IsAdministrator
from .models import Branch


class BranchSerializer(serializers.ModelSerializer):
    class Meta:
        model = Branch
        fields = "__all__"


class BranchViewSet(viewsets.ModelViewSet):
    queryset = Branch.objects.order_by("id")
    serializer_class = BranchSerializer

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAdministrator()]
        return super().get_permissions()


router = DefaultRouter()
router.register("", BranchViewSet, basename="branches")
urlpatterns = [path("", include(router.urls))]
