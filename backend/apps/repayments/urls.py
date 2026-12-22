from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import RepaymentViewSet

router = DefaultRouter()
router.register("", RepaymentViewSet, basename="repayments")
urlpatterns = [path("", include(router.urls))]
