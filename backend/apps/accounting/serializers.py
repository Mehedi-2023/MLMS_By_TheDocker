from rest_framework import serializers

from .models import LedgerEntry


class LedgerEntrySerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)

    class Meta:
        model = LedgerEntry
        fields = "__all__"


def _money():
    return serializers.DecimalField(max_digits=18, decimal_places=2)


class IncomeStatementSerializer(serializers.Serializer):
    interest_income = _money()
    fee_income = _money()
    total_revenue = _money()
    loan_loss_provision = _money()
    net_income = _money()


class BalanceSheetSerializer(serializers.Serializer):
    branch_cash = _money()
    bank_and_mobile_money = _money()
    loan_receivables = _money()
    loan_loss_reserve = _money()
    total_assets = _money()
    member_savings = _money()
    branch_capital = _money()
    retained_surplus = _money()
    total_liabilities_and_equity = _money()


class FinancialStatementsSerializer(serializers.Serializer):
    income_statement = IncomeStatementSerializer()
    balance_sheet = BalanceSheetSerializer()
    is_balanced = serializers.BooleanField()
