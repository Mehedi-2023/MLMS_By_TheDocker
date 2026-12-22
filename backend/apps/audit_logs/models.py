from django.db import models
from django.utils import timezone


class AuditLog(models.Model):
    actor = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    # Kept separately because the hash must not change if the user row is removed.
    actor_ref = models.CharField(max_length=32, default="system")
    actor_email = models.EmailField()
    actor_role = models.CharField(max_length=48)
    action = models.CharField(max_length=64, db_index=True)
    entity_type = models.CharField(max_length=48)
    entity_id = models.CharField(max_length=64)
    ip_address = models.GenericIPAddressField(default="127.0.0.1")
    metadata_json = models.JSONField(default=dict)
    prev_hash = models.CharField(max_length=64)
    integrity_hash = models.CharField(max_length=64)
    # Version 1 did not cover actor, role, IP address or time.
    hash_version = models.PositiveSmallIntegerField(default=2)
    created_at = models.DateTimeField(default=timezone.now)


class AuditChainHead(models.Model):
    """Single locked row that serialises writers and exposes removal of the newest entries."""

    last_hash = models.CharField(max_length=64)
    entry_count = models.PositiveBigIntegerField(default=0)
