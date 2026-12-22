from rest_framework import serializers

from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        exclude = ["actor_ref", "hash_version"]


class AuditVerificationSerializer(serializers.Serializer):
    valid = serializers.BooleanField()
    total_entries = serializers.IntegerField()
    broken_at_id = serializers.IntegerField(allow_null=True)
