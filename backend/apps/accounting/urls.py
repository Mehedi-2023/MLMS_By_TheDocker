from django.db.models import Sum
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.loans.models import Loan
from apps.organization.models import Branch
from .models import LedgerEntry


class FinancialStatementsView(APIView):
    def get(self, request):
        interest = LedgerEntry.objects.filter(account_type="INTEREST_INCOME").aggregate(s=Sum("amount"))["s"] or 0
        fees = LedgerEntry.objects.filter(account_type="FEE_INCOME").aggregate(s=Sum("amount"))["s"] or 0
        cash = Branch.objects.aggregate(s=Sum("cash_drawer_balance"))["s"] or 0
        receivable = Loan.objects.filter(status__in=["ACTIVE", "OVERDUE"]).aggregate(s=Sum("outstanding_balance"))["s"] or 0
        return Response({
            "income_statement": {
                "interest_income": str(interest),
                "fee_income": str(fees),
                "total_revenue": str(interest + fees),
            },
            "balance_sheet": {
                "branch_cash": str(cash),
                "loan_receivables": str(receivable),
            },
        })


urlpatterns = [
    path("statements/", FinancialStatementsView.as_view(), name="financial_statements"),
]
