from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import LoanApplicationViewSet

router = DefaultRouter()
router.register("", LoanApplicationViewSet, basename="loan-applications")
urlpatterns = [path("", include(router.urls))]
