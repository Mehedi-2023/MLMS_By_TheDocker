from django.db import transaction


class AuditedWritesMixin:
    """Audit create and update on simple configuration viewsets."""

    audit_entity = ""

    def _audit(self, instance, verb: str, serializer) -> None:
        from apps.audit_logs.services import record_audit

        record_audit(
            actor=self.request.user,
            action=f"{self.audit_entity.upper()}_{verb}",
            entity_type=self.audit_entity,
            entity_id=instance.code,
            metadata={name: str(value) for name, value in serializer.validated_data.items()},
        )

    def perform_create(self, serializer):
        with transaction.atomic():
            self._audit(serializer.save(), "CREATED", serializer)

    def perform_update(self, serializer):
        with transaction.atomic():
            self._audit(serializer.save(), "UPDATED", serializer)
