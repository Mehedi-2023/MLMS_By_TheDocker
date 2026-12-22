from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AlertRuleViewSet, EmailAlertLogListView, OverdueAlertScanView

router = DefaultRouter()
router.register("rules", AlertRuleViewSet, basename="alert-rules")

urlpatterns = [
    path("alerts/", EmailAlertLogListView.as_view(), name="email_alerts"),
    path("scan-overdue/", OverdueAlertScanView.as_view(), name="scan_overdue"),
    path("", include(router.urls)),
]
