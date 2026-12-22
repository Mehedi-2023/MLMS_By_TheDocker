from django.core.mail import send_mail
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.loans.models import Loan
from .models import AlertRule, EmailAlertLog


class OverdueAlertScanView(APIView):
    def post(self, request):
        overdue = Loan.objects.select_related("member").filter(status="OVERDUE")
        sent = 0
        for loan in overdue:
            subject = f"Repayment Reminder: {loan.loan_number}"
            body = f"Dear {loan.member.full_name}, your loan {loan.loan_number} is {loan.days_past_due} days past due."
            send_mail(subject, body, None, [loan.member.email], fail_silently=True)
            EmailAlertLog.objects.create(
                alert_code=f"ALT-{loan.id:05d}",
                rule_code="OVERDUE_REPAYMENT",
                recipient_email=loan.member.email,
                subject=subject,
                body=body,
                delivery_status="DISPATCHED",
            )
            sent += 1
        return Response({"scanned": overdue.count(), "dispatched": sent})


urlpatterns = [
    path("scan-overdue/", OverdueAlertScanView.as_view(), name="scan_overdue"),
]
