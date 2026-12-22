import logging
from decimal import Decimal

from django.conf import settings
from django.core.mail import send_mail
from django.db import models, transaction

from common.numbering import create_numbered

from .models import AlertRule, EmailAlertLog

logger = logging.getLogger(__name__)


class RuleCode(models.TextChoices):
    OVERDUE_REPAYMENT = "OVERDUE_REPAYMENT"
    LARGE_DISBURSEMENT = "LARGE_DISBURSEMENT"
    LOAN_APPROVED = "LOAN_APPROVED"
    FAILED_LOGIN_SPIKE = "FAILED_LOGIN_SPIKE"
    ADMIN_ROLE_CHANGE = "ADMIN_ROLE_CHANGE"


class DeliveryStatus(models.TextChoices):
    QUEUED = "QUEUED"
    SENT = "SENT"
    FAILED = "FAILED"


def send_alert(
    rule_code: str, *, recipient: str, subject: str, body: str, actor=None, reference: str = "", value=None
) -> EmailAlertLog | None:
    """Log an alert and email it after commit. Returns None if the rule is off or below its threshold."""
    rule = AlertRule.objects.filter(rule_code=rule_code).first()
    if rule is not None:
        if not rule.is_enabled:
            return None
        if value is not None and Decimal(value) < rule.threshold_value:
            return None
    log = create_numbered(
        EmailAlertLog,
        "alert_code",
        "ALT",
        rule_code=rule_code,
        recipient_email=recipient,
        subject=subject[:200],
        body=body,
        reference=reference,
        triggered_by=actor,
        delivery_status=DeliveryStatus.QUEUED,
    )
    transaction.on_commit(lambda: _deliver(log.pk))
    return log


def _deliver(log_id: int) -> None:
    log = EmailAlertLog.objects.get(pk=log_id)
    try:
        send_mail(log.subject, log.body, settings.DEFAULT_FROM_EMAIL, [log.recipient_email])
        log.delivery_status = DeliveryStatus.SENT
    except Exception:  # The business action is already committed; a mail failure must not break it.
        logger.exception("Could not send alert %s", log.alert_code)
        log.delivery_status = DeliveryStatus.FAILED
    log.save(update_fields=["delivery_status"])


def notify_administrators(rule_code: str, *, subject: str, body: str, value=None, actor=None, reference="") -> None:
    from apps.accounts.models import User, UserRole

    for email in User.objects.filter(role=UserRole.ADMINISTRATOR, is_active=True).values_list("email", flat=True):
        send_alert(
            rule_code, recipient=email, subject=subject, body=body, value=value, actor=actor, reference=reference
        )


def send_overdue_reminders(*, loans, actor) -> dict:
    """At most one reminder per loan per day."""
    from django.utils import timezone

    from apps.audit_logs.services import record_audit

    start_of_day = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    already_sent = set(
        EmailAlertLog.objects.filter(
            rule_code=RuleCode.OVERDUE_REPAYMENT, created_at__gte=start_of_day
        ).values_list("reference", flat=True)
    )
    scanned = queued = 0
    with transaction.atomic():
        for loan in loans.select_related("member"):
            scanned += 1
            if loan.loan_number in already_sent:
                continue
            alert = send_alert(
                RuleCode.OVERDUE_REPAYMENT,
                recipient=loan.member.email,
                value=loan.days_past_due,
                subject=f"Repayment reminder: loan {loan.loan_number}",
                body=f"Dear {loan.member.full_name}, your loan {loan.loan_number} is {loan.days_past_due} days "
                f"past due with an outstanding balance of {loan.outstanding_balance:,}. "
                "Please contact your branch to pay the overdue installment.",
                actor=actor,
                reference=loan.loan_number,
            )
            queued += alert is not None
        record_audit(
            actor=actor, action="OVERDUE_EMAIL_SCAN_EXECUTED", entity_type="notification", entity_id=queued,
            metadata={"scanned": scanned, "queued": queued},
        )
    return {"scanned": scanned, "queued": queued}
