from django.urls import path

from .views import OverdueAlertScanView

urlpatterns = [
    path("scan-overdue/", OverdueAlertScanView.as_view(), name="scan_overdue"),
]
