from django.db import models


class CashDrawerSession(models.Model):
    branch = models.ForeignKey("organization.Branch", on_delete=models.PROTECT)
    cashier = models.ForeignKey("accounts.User", on_delete=models.PROTECT)
    opening_balance = models.DecimalField(max_digits=14, decimal_places=2)
    closing_balance = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    # Drawer balance according to the system when the session was closed.
    expected_balance = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    opened_at = models.DateTimeField(auto_now_add=True)
    closed_at = models.DateTimeField(null=True, blank=True)
