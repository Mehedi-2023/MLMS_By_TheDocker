from django.urls import path

from .views import AuditLogListView, AuditLogVerifyView

urlpatterns = [
    path("", AuditLogListView.as_view(), name="audit_log_list"),
    path("verify/", AuditLogVerifyView.as_view(), name="audit_log_verify"),
]
