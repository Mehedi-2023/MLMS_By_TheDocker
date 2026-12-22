import hashlib
import json

from django.db import models, transaction


class AuditLog(models.Model):
    actor = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    actor_email = models.EmailField()
    actor_role = models.CharField(max_length=48)
    action = models.CharField(max_length=64, db_index=True)
    entity_type = models.CharField(max_length=48)
    entity_id = models.CharField(max_length=64)
    ip_address = models.GenericIPAddressField(default="127.0.0.1")
    metadata_json = models.JSONField(default=dict)
    prev_hash = models.CharField(max_length=64)
    integrity_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    @transaction.atomic
    def record(cls, actor, action: str, entity_type: str, entity_id: str, metadata: dict | None = None):
        last = cls.objects.select_for_update().order_by("-id").first()
        prev_hash = last.integrity_hash if last else "GENESIS_00000000000000000000000000000000"
        payload = json.dumps(metadata or {}, sort_keys=True)
        canonical = f"{prev_hash}|{getattr(actor, 'email', 'system')}|{action}|{entity_type}|{entity_id}|{payload}"
        digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        return cls.objects.create(
            actor=actor if getattr(actor, "is_authenticated", False) else None,
            actor_email=getattr(actor, "email", "system@meridian.local"),
            actor_role=getattr(actor, "role", "System"),
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            metadata_json=metadata or {},
            prev_hash=prev_hash,
            integrity_hash=digest,
        )
