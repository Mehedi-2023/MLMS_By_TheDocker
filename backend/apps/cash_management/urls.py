from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CashDrawerViewSet

router = DefaultRouter()
router.register("", CashDrawerViewSet, basename="cash-drawers")
urlpatterns = [path("", include(router.urls))]
