from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import LoanQuoteView, LoanViewSet

router = DefaultRouter()
router.register("", LoanViewSet, basename="loans")
urlpatterns = [
    path("quote/", LoanQuoteView.as_view(), name="loan_quote"),
    path("", include(router.urls)),
]
