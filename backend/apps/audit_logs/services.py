import hashlib
import json
from datetime import UTC

from django.db import transaction
from django.utils import timezone

from common.middleware import get_client_ip

from .models import AuditChainHead, AuditLog

GENESIS_HASH = "GENESIS_00000000000000000000000000000000"
CHAIN_HEAD_ID = 1


def _compute_hash(row: AuditLog) -> str:
    metadata = json.dumps(row.metadata_json or {}, sort_keys=True)
    if row.hash_version == 1:
        parts = [row.prev_hash, row.actor_email, row.action, row.entity_type, row.entity_id, metadata]
        return hashlib.sha256("|".join(parts).encode()).hexdigest()
    # JSON avoids ambiguity when a value itself contains a separator.
    canonical = json.dumps(
        [
            row.prev_hash,
            row.created_at.astimezone(UTC).isoformat(timespec="microseconds"),
            row.actor_ref,
            row.actor_email,
            row.actor_role,
            row.action,
            row.entity_type,
            row.entity_id,
            str(row.ip_address),
            metadata,
        ]
    )
    return hashlib.sha256(canonical.encode()).hexdigest()


def _lock_head() -> AuditChainHead:
    AuditChainHead.objects.get_or_create(pk=CHAIN_HEAD_ID, defaults={"last_hash": GENESIS_HASH})
    return AuditChainHead.objects.select_for_update().get(pk=CHAIN_HEAD_ID)


@transaction.atomic
def record_audit(*, actor, action: str, entity_type: str, entity_id, metadata=None, email: str = "") -> AuditLog:
    """Call last inside a business transaction: it holds the chain lock until commit."""
    head = _lock_head()
    row = AuditLog(
        actor=actor,
        actor_ref=str(actor.pk) if actor else "system",
        actor_email=actor.email if actor else (email[:254] or "system@meridian.local"),
        actor_role=actor.role if actor else "System",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id)[:64],
        ip_address=get_client_ip(),
        metadata_json=metadata or {},
        prev_hash=head.last_hash,
        created_at=timezone.now(),
    )
    row.integrity_hash = _compute_hash(row)
    row.save()
    head.last_hash = row.integrity_hash
    head.entry_count += 1
    head.save(update_fields=["last_hash", "entry_count"])
    return row


@transaction.atomic
def verify_audit_chain() -> dict:
    head = _lock_head()
    expected_prev, total = GENESIS_HASH, 0
    for row in AuditLog.objects.order_by("id").iterator(chunk_size=1000):
        total += 1
        if row.prev_hash != expected_prev or _compute_hash(row) != row.integrity_hash:
            return {"valid": False, "total_entries": head.entry_count, "broken_at_id": row.id}
        expected_prev = row.integrity_hash
    valid = expected_prev == head.last_hash and total == head.entry_count
    return {"valid": valid, "total_entries": total, "broken_at_id": None}
