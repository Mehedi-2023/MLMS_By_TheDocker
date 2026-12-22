from decimal import Decimal
from types import SimpleNamespace

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.accounts.services import create_session
from apps.cash_management.services import adjust_branch_cash
from apps.loan_applications.services import approve_application, submit_application
from apps.loan_products.models import LoanProduct
from apps.loans.services import disburse_loan
from apps.members.models import KycStatus
from apps.members.services import create_member
from apps.organization.models import Branch

PASSWORD = "Correct-Horse-42"


def make_user(role, branch=None, **extra):
    extra.setdefault("two_factor_enabled", True)
    email = extra.pop("email", f"{role.split()[0].lower()}-{branch.code if branch else 'none'}@example.com".lower())
    return User.objects.create_user(email, f"{role} User", role, PASSWORD, branch=branch, **extra)


def client_for(user):
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {create_session(user, 'pytest', True).token}")
    return client


def build_world():
    main = Branch.objects.create(code="MAIN", name="Main", region="R", address="A")
    other = Branch.objects.create(code="OTHER", name="Other", region="R", address="A")
    admin = make_user(UserRole.ADMINISTRATOR)
    main = adjust_branch_cash(branch=main, amount=Decimal("200000"), reason="Capital", actor=admin)
    product = LoanProduct.objects.create(
        code="P50", name="Micro 50W", interest_rate_pct=Decimal("12"), term_weeks=50,
        min_amount=Decimal("1000"), max_amount=Decimal("100000"), grace_days=3,
    )
    world = SimpleNamespace(
        main=main,
        other=other,
        admin=admin,
        product=product,
        officer=make_user(UserRole.LOAN_OFFICER, main),
        approver=make_user(UserRole.APPROVING_OFFICER, main),
        field=make_user(UserRole.FIELD_OFFICER, main),
        cashier=make_user(UserRole.CASHIER, main),
        outsider=make_user(UserRole.CASHIER, other),
    )
    world.member = create_member(
        actor=admin,
        pii={"national_id": "NID-12345678", "phone": "+15550142", "address": "1 Road"},
        full_name="Amara Okafor", email="amara@example.com", occupation="Tailor",
        monthly_income=Decimal("18500"), branch=main, kyc_status=KycStatus.VERIFIED,
    )
    return world


def make_ready_loan(world, amount="50000"):
    application = submit_application(
        member=world.member, product=world.product, requested_amount=Decimal(amount), purpose="Stock",
        actor=world.officer,
    )
    return approve_application(application_id=application.pk, notes="", actor=world.approver)


def make_active_loan(world, amount="50000"):
    return disburse_loan(loan_id=make_ready_loan(world, amount).pk, actor=world.cashier)


@pytest.fixture
def world(db):
    return build_world()
