from django.urls import path

from .views import ComplianceExportView, PortfolioAnalyticsView

urlpatterns = [
    path("analytics/", PortfolioAnalyticsView.as_view(), name="portfolio_analytics"),
    path("compliance-export/", ComplianceExportView.as_view(), name="compliance_export"),
]
