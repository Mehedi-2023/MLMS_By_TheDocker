from apps.accounts.models import UserRole
from apps.members.models import Member
from conftest import client_for, make_active_loan, make_user

APPLY = "/api/v1/portal/applications/"
OVERVIEW = "/api/v1/portal/overview/"


def borrower(email="bob@example.com"):
    return make_user(UserRole.BORROWER, email=email, two_factor_required=False, two_factor_enabled=False)


def payload(world, **extra):
    return {
        "product": world.product.pk, "requested_amount": "5000", "purpose": "Tools", "branch": world.main.pk,
        "national_id": "NID-999888", "phone": "5550100", "address": "2 Road", **extra,
    }


def test_borrower_application_waits_for_kyc(world):
    user = borrower()
    created = client_for(user).post(APPLY, payload(world), format="json")
    assert created.status_code == 201, created.data
    member = Member.objects.get(user=user)
    approve = f"/api/v1/loan-applications/{created.data['id']}/approve/"
    approver = client_for(world.approver)
    blocked = approver.post(approve)
    assert blocked.status_code == 400 and blocked.data["code"] == "kyc_not_verified"
    approver.post(f"/api/v1/members/{member.pk}/kyc-review/", {"kyc_status": "VERIFIED"})
    assert approver.post(approve).status_code == 200
    assert approver.post(approve).status_code == 409
    overview = client_for(user).get(OVERVIEW).data
    assert len(overview["applications"]) == len(overview["loans"]) == 1
    # A second application reuses the member record.
    again = {"product": world.product.pk, "requested_amount": "2000", "purpose": "More"}
    assert client_for(user).post(APPLY, again, format="json").status_code == 201
    assert Member.objects.filter(user=user).count() == 1


def test_registering_a_members_email_does_not_expose_their_loans(world):
    make_active_loan(world)
    client = client_for(borrower(world.member.email))
    assert client.get(OVERVIEW).data == {"member": None, "applications": [], "loans": []}
    response = client.post(APPLY, payload(world), format="json")
    assert response.status_code == 409 and response.data["code"] == "account_link_required"
    link = f"/api/v1/members/{world.member.pk}/link-account/"
    assert client_for(world.officer).post(link, {"email": world.member.email}).status_code == 200
    assert len(client.get(OVERVIEW).data["loans"]) == 1


def test_first_application_needs_personal_details_and_valid_amount(world):
    client = client_for(borrower())
    incomplete = payload(world)
    del incomplete["phone"]
    assert client.post(APPLY, incomplete, format="json").data["code"] == "kyc_required"
    assert client.post(APPLY, payload(world, requested_amount="1"), format="json").data["code"] == "amount_out_of_range"
    assert not Member.objects.filter(email="bob@example.com").exists()


def test_public_catalog_hides_cash_and_quote_works(world, client):
    catalog = client.get("/api/v1/portal/catalog/").json()
    assert "cash_drawer_balance" not in catalog["branches"][0]
    quote = client.post(
        "/api/v1/loans/quote/", {"principal_amount": "50000", "interest_rate_pct": "12", "term_weeks": 50}
    ).json()
    assert (quote["total_payable"], quote["weekly_installment"]) == ("56000.00", "1120.00")


def test_rejection_needs_a_reason(world):
    officer = client_for(world.officer)
    data = {"member": world.member.pk, "product": world.product.pk, "requested_amount": "5000", "purpose": "x"}
    created = officer.post("/api/v1/loan-applications/", data)
    assert created.status_code == 201, created.data
    url = f"/api/v1/loan-applications/{created.data['id']}/reject/"
    approver = client_for(world.approver)
    assert approver.post(url).status_code == 400
    assert approver.post(url, {"review_notes": "Too much debt"}).data["status"] == "REJECTED"
