import pytest

from apps.audit_logs.models import AuditLog
from apps.audit_logs.services import record_audit, verify_audit_chain


@pytest.fixture
def chain(db):
    for index in range(4):
        record_audit(actor=None, action="TEST", entity_type="t", entity_id=index, metadata={"b": 1, "a": "é|x"})


def test_untouched_chain_is_valid(chain):
    assert verify_audit_chain() == {"valid": True, "total_entries": 4, "broken_at_id": None}


@pytest.mark.parametrize(
    "change", [{"actor_role": "Administrator"}, {"ip_address": "9.9.9.9"}, {"metadata_json": {}}, {"action": "X"}]
)
def test_edits_are_detected(chain, change):
    row = AuditLog.objects.order_by("id")[1]
    AuditLog.objects.filter(pk=row.pk).update(**change)
    assert verify_audit_chain()["broken_at_id"] == row.pk


def test_removing_the_newest_entry_is_detected(chain):
    AuditLog.objects.order_by("-id").first().delete()
    assert verify_audit_chain()["valid"] is False
