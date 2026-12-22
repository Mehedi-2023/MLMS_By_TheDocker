from django.db import migrations

GENESIS_HASH = "GENESIS_00000000000000000000000000000000"


def forwards(apps, schema_editor):
    AuditLog = apps.get_model("audit_logs", "AuditLog")
    AuditChainHead = apps.get_model("audit_logs", "AuditChainHead")
    # Rows written before this release used the version 1 hash.
    AuditLog.objects.update(hash_version=1)
    last = AuditLog.objects.order_by("-id").first()
    AuditChainHead.objects.create(
        pk=1,
        last_hash=last.integrity_hash if last else GENESIS_HASH,
        entry_count=AuditLog.objects.count(),
    )


class Migration(migrations.Migration):
    dependencies = [("audit_logs", "0002_phase4")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
