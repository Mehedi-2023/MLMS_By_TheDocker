from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, OuterRef, Q, Subquery, Sum
from django.utils import timezone

from apps.accounting.models import Account, LedgerEntry
from apps.loan_applications.models import ApplicationStatus, LoanApplication
from apps.loans.models import OPEN_STATUSES, Loan, LoanStatus
from apps.members.models import Member
from apps.organization.models import Branch
from apps.repayments.models import Repayment
from common.scoping import scope_to_branch

ZERO = Decimal("0.00")
TREND_WEEKS = 8


def _percent(part: Decimal, whole: Decimal) -> Decimal:
    return (part * 100 / whole).quantize(ZERO) if whole else ZERO


def _per_branch(queryset, expression):
    """Correlated subquery, so joining several tables cannot multiply the totals."""
    return Subquery(queryset.filter(branch=OuterRef("pk")).order_by().values("branch").annotate(v=expression).values("v"))


def portfolio_analytics(user) -> dict:
    loans = scope_to_branch(Loan.objects.all(), user)
    repayments = scope_to_branch(Repayment.objects.all(), user)
    ledger = scope_to_branch(LedgerEntry.objects.all(), user)
    disbursed = Q(disbursed_at__isnull=False)
    is_open = Q(status__in=OPEN_STATUSES)

    totals = loans.aggregate(
        active_loans=Count("pk", filter=is_open),
        overdue_loans=Count("pk", filter=Q(status=LoanStatus.OVERDUE)),
        ready_for_disbursement=Count("pk", filter=Q(status=LoanStatus.READY)),
        total_disbursed_principal=Sum("principal_amount", filter=disbursed, default=ZERO),
        active_outstanding=Sum("outstanding_balance", filter=is_open, default=ZERO),
        par_amount=Sum("outstanding_balance", filter=Q(status=LoanStatus.OVERDUE), default=ZERO),
        total_collected=Sum("paid_amount", default=ZERO),
        payable=Sum("total_payable", filter=disbursed, default=ZERO),
    )
    payable = totals.pop("payable")
    members = scope_to_branch(Member.objects.all(), user).aggregate(
        total_members=Count("pk"), total_savings=Sum("savings_balance", default=ZERO)
    )
    income = ledger.aggregate(
        interest_income=Sum("amount", filter=Q(account_type=Account.INTEREST_INCOME), default=ZERO),
        fee_income=Sum("amount", filter=Q(account_type=Account.FEE_INCOME), default=ZERO),
    )
    pending = scope_to_branch(LoanApplication.objects.filter(status=ApplicationStatus.PENDING_REVIEW), user).count()

    branches = scope_to_branch(Branch.objects.order_by("id"), user, "pk").annotate(
        member_count=_per_branch(Member.objects, Count("pk")),
        outstanding_portfolio=_per_branch(Loan.objects.filter(is_open), Sum("outstanding_balance")),
        collected_total=_per_branch(Loan.objects, Sum("paid_amount")),
    )

    return {
        "generated_at": timezone.now(),
        "kpis": {
            **members,
            **totals,
            **income,
            "pending_applications": pending,
            "par_ratio_pct": _percent(totals["par_amount"], totals["active_outstanding"]),
            "collection_rate_pct": _percent(totals["total_collected"], payable),
        },
        "branch_breakdown": [
            {
                "id": b.pk,
                "code": b.code,
                "name": b.name,
                "region": b.region,
                "cash_drawer_balance": b.cash_drawer_balance,
                "member_count": b.member_count or 0,
                "outstanding_portfolio": b.outstanding_portfolio or ZERO,
                "collected_total": b.collected_total or ZERO,
            }
            for b in branches
        ],
        "repayment_by_channel": list(
            repayments.order_by()
            .values("payment_channel")
            .annotate(count=Count("pk"), total=Sum("amount"))
            .order_by("payment_channel")
        ),
        "weekly_trend": _weekly_trend(loans, repayments),
        "recent_repayments": repayments.select_related("loan", "member", "branch", "collected_by").order_by("-id")[:8],
    }


def _weekly_trend(loans, repayments) -> list[dict]:
    now = timezone.now()
    trend = []
    for weeks_ago in range(TREND_WEEKS - 1, -1, -1):
        end = now - timedelta(weeks=weeks_ago)
        start = end - timedelta(weeks=1)
        trend.append(
            {
                "week_ending": timezone.localdate(end),
                "disbursed": loans.filter(disbursed_at__gt=start, disbursed_at__lte=end).aggregate(
                    s=Sum("principal_amount", default=ZERO)
                )["s"],
                "collected": repayments.filter(collected_at__gt=start, collected_at__lte=end).aggregate(
                    s=Sum("amount", default=ZERO)
                )["s"],
            }
        )
    return trend
