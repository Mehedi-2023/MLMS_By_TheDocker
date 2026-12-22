from django.urls import include, path
from django.views.generic import RedirectView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from .health import health

urlpatterns = [
    path("", RedirectView.as_view(url="/api/docs/", permanent=False), name="home"),
    path("api/health/", health, name="health"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/organization/", include("apps.organization.urls")),
    path("api/v1/members/", include("apps.members.urls")),
    path("api/v1/loan-products/", include("apps.loan_products.urls")),
    path("api/v1/loan-applications/", include("apps.loan_applications.urls")),
    path("api/v1/portal/", include("apps.loan_applications.portal_urls")),
    path("api/v1/loans/", include("apps.loans.urls")),
    path("api/v1/repayments/", include("apps.repayments.urls")),
    path("api/v1/savings/", include("apps.savings.urls")),
    path("api/v1/accounting/", include("apps.accounting.urls")),
    path("api/v1/cash/", include("apps.cash_management.urls")),
    path("api/v1/reports/", include("apps.reports.urls")),
    path("api/v1/notifications/", include("apps.notifications.urls")),
    path("api/v1/audit-logs/", include("apps.audit_logs.urls")),
]
