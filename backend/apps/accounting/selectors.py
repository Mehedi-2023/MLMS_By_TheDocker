from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Q, Sum

from apps.loans.models import Loan, LoanStatus
from common.scoping import scope_to_branch

from .models import Account, Direction, LedgerEntry

ZERO = Decimal("0.00")
PAR_PROVISION_RATE = Decimal("0.25")


def financial_statements(user) -> dict:
    totals = {
        row["account_type"]: (row["debit"] or ZERO, row["credit"] or ZERO)
        for row in scope_to_branch(LedgerEntry.objects.all(), user)
        .values("account_type")
        .annotate(
            debit=Sum("amount", filter=Q(direction=Direction.DEBIT)),
            credit=Sum("amount", filter=Q(direction=Direction.CREDIT)),
        )
        .order_by()
    }

    def debit_balance(account):
        debit, credit = totals.get(account, (ZERO, ZERO))
        return debit - credit

    def credit_balance(account):
        return -debit_balance(account)

    overdue = (
        scope_to_branch(Loan.objects.filter(status=LoanStatus.OVERDUE), user).aggregate(
            s=Sum("outstanding_balance")
        )["s"]
        or ZERO
    )
    provision = (overdue * PAR_PROVISION_RATE).quantize(ZERO, rounding=ROUND_HALF_UP)

    cash = debit_balance(Account.BRANCH_CASH)
    bank = debit_balance(Account.BANK_CLEARING)
    receivable = debit_balance(Account.LOAN_PRINCIPAL_RECEIVABLE)
    savings = credit_balance(Account.MEMBER_SAVINGS)
    capital = credit_balance(Account.BRANCH_CAPITAL)
    interest = credit_balance(Account.INTEREST_INCOME)
    fees = credit_balance(Account.FEE_INCOME)
    revenue = interest + fees
    net_income = revenue - provision
    total_assets = cash + bank + receivable - provision
    total_liabilities_and_equity = savings + capital + net_income

    return {
        "income_statement": {
            "interest_income": interest,
            "fee_income": fees,
            "total_revenue": revenue,
            "loan_loss_provision": provision,
            "net_income": net_income,
        },
        "balance_sheet": {
            "branch_cash": cash,
            "bank_and_mobile_money": bank,
            "loan_receivables": receivable,
            "loan_loss_reserve": provision,
            "total_assets": total_assets,
            "member_savings": savings,
            "branch_capital": capital,
            "retained_surplus": net_income,
            "total_liabilities_and_equity": total_liabilities_and_equity,
        },
        "is_balanced": total_assets == total_liabilities_and_equity,
    }
