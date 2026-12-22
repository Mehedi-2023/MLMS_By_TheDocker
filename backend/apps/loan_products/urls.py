from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import LoanProductViewSet

router = DefaultRouter()
router.register("", LoanProductViewSet, basename="loan-products")
urlpatterns = [path("", include(router.urls))]
