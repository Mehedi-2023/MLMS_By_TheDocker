from rest_framework import serializers

from .models import AlertRule, EmailAlertLog


class AlertRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = AlertRule
        fields = "__all__"
        read_only_fields = ["rule_code", "name", "trigger_event", "recipient_role"]
        extra_kwargs = {"threshold_value": {"min_value": 0}}


class EmailAlertLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmailAlertLog
        fields = "__all__"


class OverdueScanSerializer(serializers.Serializer):
    scanned = serializers.IntegerField()
    queued = serializers.IntegerField()
