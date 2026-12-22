from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.models import User, UserRole
from apps.cash_management.services import adjust_branch_cash
from apps.loan_products.models import LoanProduct
from apps.organization.models import Branch

BRANCHES = [
    ("BR-HQ-01", "Central Metro Branch", "Metro Core", "142 Market Street, Suite 400", "485000"),
    ("BR-NTH-02", "Northern Cooperative Hub", "North Valley", "88 Civic Plaza, North District", "290000"),
    ("BR-EST-03", "Eastern Agri-Trade Office", "East Basin", "215 Harvest Way, East Sector", "215000"),
]
PRODUCTS = [
    ("LP-MICRO-50", "Micro-Enterprise 50W", "12.0", 50, "5000", "150000", "1.5", 3),
    ("LP-AGRI-36", "Seasonal Agri-Credit 36W", "10.5", 36, "10000", "200000", "1.0", 5),
    ("LP-WORK-25", "Working Capital Express 25W", "9.0", 25, "5000", "75000", "1.25", 2),
    ("LP-GROUP-52", "Solidarity Group Growth 52W", "11.5", 52, "15000", "300000", "1.5", 3),
]
STAFF = [
    ("loan.officer@example.com", "Demo Loan Officer", UserRole.LOAN_OFFICER),
    ("approver@example.com", "Demo Approving Officer", UserRole.APPROVING_OFFICER),
    ("field.officer@example.com", "Demo Field Officer", UserRole.FIELD_OFFICER),
    ("cashier@example.com", "Demo Cashier", UserRole.CASHIER),
]


class Command(BaseCommand):
    help = "Development only: demo branches, loan products and one user per staff role."

    def add_arguments(self, parser):
        parser.add_argument("--password", required=True, help="Password for the demo staff accounts.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_demo is disabled when DEBUG is off.")
        for code, name, region, address, cash in BRANCHES:
            branch, created = Branch.objects.get_or_create(
                code=code, defaults={"name": name, "region": region, "address": address}
            )
            if created:
                adjust_branch_cash(branch=branch, amount=Decimal(cash), reason="Demo opening capital", actor=None)
        for code, name, rate, weeks, minimum, maximum, fee, grace in PRODUCTS:
            LoanProduct.objects.get_or_create(
                code=code,
                defaults={
                    "name": name,
                    "interest_rate_pct": Decimal(rate),
                    "term_weeks": weeks,
                    "min_amount": Decimal(minimum),
                    "max_amount": Decimal(maximum),
                    "processing_fee_pct": Decimal(fee),
                    "grace_days": grace,
                },
            )
        head_office = Branch.objects.get(code=BRANCHES[0][0])
        for email, name, role in STAFF:
            if not User.objects.filter(email=email).exists():
                User.objects.create_user(email, name, role, options["password"], branch=head_office)
        self.stdout.write("Demo data is ready.")
