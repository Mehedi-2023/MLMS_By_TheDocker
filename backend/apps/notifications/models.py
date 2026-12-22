from django.db import models


class AlertRule(models.Model):
    rule_code = models.CharField(max_length=48, unique=True)
    name = models.CharField(max_length=120)
    trigger_event = models.CharField(max_length=48, blank=True, default="")
    recipient_role = models.CharField(max_length=48)
    threshold_value = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_enabled = models.BooleanField(default=True)


class EmailAlertLog(models.Model):
    alert_code = models.CharField(max_length=48, unique=True)
    rule_code = models.CharField(max_length=48)
    recipient_email = models.EmailField()
    subject = models.CharField(max_length=200)
    body = models.TextField()
    # Record the alert is about, e.g. a loan number.
    reference = models.CharField(max_length=64, blank=True, default="", db_index=True)
    triggered_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    delivery_status = models.CharField(max_length=32)
    created_at = models.DateTimeField(auto_now_add=True)
