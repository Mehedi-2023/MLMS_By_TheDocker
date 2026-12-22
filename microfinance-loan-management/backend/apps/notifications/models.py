from django.db import models


class AlertRule(models.Model):
    rule_code = models.CharField(max_length=48, unique=True)
    name = models.CharField(max_length=120)
    recipient_role = models.CharField(max_length=48)
    threshold_value = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_enabled = models.BooleanField(default=True)


class EmailAlertLog(models.Model):
    alert_code = models.CharField(max_length=48, unique=True)
    rule_code = models.CharField(max_length=48)
    recipient_email = models.EmailField()
    subject = models.CharField(max_length=200)
    body = models.TextField()
    delivery_status = models.CharField(max_length=32)
    created_at = models.DateTimeField(auto_now_add=True)
