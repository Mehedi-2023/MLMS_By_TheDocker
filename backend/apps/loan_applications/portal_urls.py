from django.urls import path

from .views import BorrowerApplicationView, BorrowerOverviewView, PublicCatalogView

urlpatterns = [
    path("catalog/", PublicCatalogView.as_view(), name="portal_catalog"),
    path("overview/", BorrowerOverviewView.as_view(), name="portal_overview"),
    path("applications/", BorrowerApplicationView.as_view(), name="portal_applications"),
]
