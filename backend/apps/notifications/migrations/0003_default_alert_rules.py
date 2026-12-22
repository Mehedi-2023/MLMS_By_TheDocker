from django.db import migrations

RULES = [
    ("OVERDUE_REPAYMENT", "Overdue Installment Reminder", "INSTALLMENT_OVERDUE_DAYS", "Borrower / Client", 3),
    ("LARGE_DISBURSEMENT", "High-Value Disbursement Notice", "LOAN_DISBURSED_AMOUNT", "Administrator", 50000),
    ("LOAN_APPROVED", "Credit Approval Notification", "LOAN_APPLICATION_APPROVED", "Borrower / Client", 0),
    ("FAILED_LOGIN_SPIKE", "Security Failed Login Alert", "AUTH_FAILED_ATTEMPTS", "Administrator", 3),
    ("ADMIN_ROLE_CHANGE", "Role Change Notification", "USER_ROLE_MODIFIED", "Affected user", 0),
]


def forwards(apps, schema_editor):
    AlertRule = apps.get_model("notifications", "AlertRule")
    for code, name, trigger, recipient, threshold in RULES:
        AlertRule.objects.get_or_create(
            rule_code=code,
            defaults={
                "name": name,
                "trigger_event": trigger,
                "recipient_role": recipient,
                "threshold_value": threshold,
            },
        )


class Migration(migrations.Migration):
    dependencies = [("notifications", "0002_phase4")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
