from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.audit_logs.services import record_audit
from apps.loans.calculations import calculate_flat_loan_quote
from apps.loans.models import Loan
from apps.members.models import KycStatus, Member
from apps.members.services import create_member
from apps.notifications.services import RuleCode, send_alert
from common.exceptions import BusinessRuleError, ConflictError
from common.numbering import create_numbered

from .models import ApplicationStatus, LoanApplication, RiskGrade


def quote_for(application: LoanApplication) -> dict:
    product = application.product
    return calculate_flat_loan_quote(
        application.requested_amount, product.interest_rate_pct, product.term_weeks, product.processing_fee_pct
    )


@transaction.atomic
def submit_application(
    *, member: Member, product, requested_amount: Decimal, purpose: str, actor, risk_grade: str = RiskGrade.LOW
) -> LoanApplication:
    if not product.is_active:
        raise BusinessRuleError("This loan product is not available.")
    if not product.min_amount <= requested_amount <= product.max_amount:
        raise BusinessRuleError(
            f"Requested amount must be between {product.min_amount:,} and {product.max_amount:,} for {product.name}.",
            code="amount_out_of_range",
        )
    application = create_numbered(
        LoanApplication,
        "application_number",
        "APP",
        member=member,
        product=product,
        branch_id=member.branch_id,
        requested_amount=requested_amount,
        purpose=purpose,
        risk_grade=risk_grade,
        submitted_by=actor,
    )
    record_audit(
        actor=actor, action="LOAN_APPLICATION_SUBMITTED", entity_type="loan_application",
        entity_id=application.application_number,
        metadata={
            "member_code": member.member_code,
            "amount": str(requested_amount),
            "product": product.code,
        },
    )
    return application


@transaction.atomic
def submit_borrower_application(*, user, branch, pii: dict | None, profile: dict, **application) -> LoanApplication:
    """First application also creates the borrower's member record, pending KYC review by staff."""
    member = Member.objects.filter(user=user).first()
    if member is None:
        if Member.objects.filter(email=user.email).exists():
            raise ConflictError(
                "A member record already uses this email. Visit your branch to link it to your login.",
                code="account_link_required",
            )
        if not pii or branch is None:
            raise BusinessRuleError(
                "Branch, national ID, phone and address are required for a first application.", code="kyc_required"
            )
        member = create_member(
            actor=user,
            action="BORROWER_SELF_ONBOARDED",
            pii=pii,
            user=user,
            full_name=user.full_name,
            email=user.email,
            branch=branch,
            kyc_status=KycStatus.PENDING,
            **profile,
        )
    return submit_application(member=member, actor=user, **application)


def _lock_pending(application_id: int) -> LoanApplication:
    application = LoanApplication.objects.select_for_update().get(pk=application_id)
    if application.status != ApplicationStatus.PENDING_REVIEW:
        raise ConflictError("Application has already been reviewed.")
    return application


def _mark_reviewed(application: LoanApplication, status: str, notes: str, actor) -> None:
    application.status = status
    application.review_notes = notes
    application.reviewed_by = actor
    application.reviewed_at = timezone.now()
    application.save()


@transaction.atomic
def approve_application(*, application_id: int, notes: str, actor) -> Loan:
    application = _lock_pending(application_id)
    member = application.member
    if member.kyc_status != KycStatus.VERIFIED:
        raise BusinessRuleError("Verify the member's KYC before approving a loan.", code="kyc_not_verified")
    _mark_reviewed(application, ApplicationStatus.APPROVED, notes, actor)
    quote = quote_for(application)
    loan = create_numbered(
        Loan,
        "loan_number",
        "LN",
        application=application,
        product=application.product,
        member=member,
        branch_id=application.branch_id,
        field_officer_id=member.assigned_field_officer_id,
        outstanding_balance=quote["total_payable"],
        **quote,
    )
    send_alert(
        RuleCode.LOAN_APPROVED,
        recipient=member.email,
        subject=f"Loan application {application.application_number} approved",
        body=f"Dear {member.full_name}, your application for {loan.principal_amount:,} was approved "
        f"as {loan.loan_number}. Please visit your branch for disbursement.",
        actor=actor,
        reference=loan.loan_number,
    )
    record_audit(
        actor=actor, action="LOAN_APPLICATION_APPROVED", entity_type="loan_application",
        entity_id=application.application_number,
        metadata={"loan_number": loan.loan_number, "principal": str(loan.principal_amount)},
    )
    return loan


@transaction.atomic
def reject_application(*, application_id: int, notes: str, actor) -> LoanApplication:
    application = _lock_pending(application_id)
    _mark_reviewed(application, ApplicationStatus.REJECTED, notes, actor)
    record_audit(
        actor=actor, action="LOAN_APPLICATION_REJECTED", entity_type="loan_application",
        entity_id=application.application_number, metadata={"reason": notes},
    )
    return application
