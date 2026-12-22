from django.db import transaction

from apps.accounts.models import User, UserRole
from apps.audit_logs.services import record_audit
from common.exceptions import BusinessRuleError, ConflictError
from common.numbering import create_numbered

from .models import KycStatus, Member


@transaction.atomic
def create_member(*, actor, pii: dict[str, str], action: str = "MEMBER_ONBOARDED_ENCRYPTED", **values) -> Member:
    member = Member(**values, created_by=actor)
    member.set_pii(**pii)
    fields = {f.attname: getattr(member, f.attname) for f in Member._meta.concrete_fields if not f.primary_key}
    member = create_numbered(Member, "member_code", "MEM", **fields)
    record_audit(
        actor=actor, action=action, entity_type="member", entity_id=member.member_code,
        metadata={"branch_id": member.branch_id, "kyc_status": member.kyc_status},
    )
    return member


@transaction.atomic
def update_member(*, member: Member, actor, pii: dict[str, str], **values) -> Member:
    member = Member.objects.select_for_update().get(pk=member.pk)
    for name, value in values.items():
        setattr(member, name, value)
    member.set_pii(**pii)
    member.save()
    record_audit(
        actor=actor, action="MEMBER_UPDATED", entity_type="member", entity_id=member.member_code,
        metadata={"fields": sorted([*values, *pii])},
    )
    return member


@transaction.atomic
def review_kyc(*, member: Member, kyc_status: str, actor) -> Member:
    member = Member.objects.select_for_update().get(pk=member.pk)
    previous, member.kyc_status = member.kyc_status, KycStatus(kyc_status)
    member.save(update_fields=["kyc_status", "updated_at"])
    record_audit(
        actor=actor, action="MEMBER_KYC_REVIEWED", entity_type="member", entity_id=member.member_code,
        metadata={"previous": previous, "new": kyc_status},
    )
    return member


@transaction.atomic
def link_borrower_account(*, member: Member, email: str, actor) -> Member:
    """Staff confirm identity in person first; borrowers can never claim a member record themselves."""
    member = Member.objects.select_for_update().get(pk=member.pk)
    if member.user_id:
        raise ConflictError("This member already has a linked login.")
    user = User.objects.filter(email=email.strip().lower(), role=UserRole.BORROWER, is_active=True).first()
    if user is None:
        raise BusinessRuleError("No active borrower account uses this email.")
    if Member.objects.filter(user=user).exists():
        raise ConflictError("This login is already linked to another member.")
    member.user = user
    member.save(update_fields=["user", "updated_at"])
    record_audit(
        actor=actor, action="MEMBER_ACCOUNT_LINKED", entity_type="member", entity_id=member.member_code,
        metadata={"user_id": user.pk},
    )
    return member
