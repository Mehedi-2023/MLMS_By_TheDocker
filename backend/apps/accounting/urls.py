from django.urls import path

from .views import FinancialStatementsView, LedgerEntryListView

urlpatterns = [
    path("statements/", FinancialStatementsView.as_view(), name="financial_statements"),
    path("ledger/", LedgerEntryListView.as_view(), name="ledger_entries"),
]
