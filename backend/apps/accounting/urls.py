from django.urls import path

from .views import FinancialStatementsView

urlpatterns = [
    path("statements/", FinancialStatementsView.as_view(), name="financial_statements"),
]
