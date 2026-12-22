from django.db import transaction
from django.urls import include, path
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from apps.audit_logs.models import AuditLog
from apps.loans.calculations import calculate_flat_loan_quote
from apps.loans.models import Loan
from common.permissions import HasRolePermission, IsApprovingOfficerOrAdmin
from .models import LoanApplication


class LoanApplicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoanApplication
        fields = "__all__"
        read_only_fields = ["status", "submitted_by", "reviewed_by", "reviewed_at"]


class LoanApplicationViewSet(viewsets.ModelViewSet):
    queryset = LoanApplication.objects.select_related("member", "product", "branch").order_by("-id")
    serializer_class = LoanApplicationSerializer
    allowed_roles = ("Administrator", "Loan Officer", "Approving Officer")
    permission_classes = [HasRolePermission]

    def perform_create(self, serializer):
        app = serializer.save(submitted_by=self.request.user)
        AuditLog.record(
            actor=self.request.user,
            action="LOAN_APPLICATION_SUBMITTED",
            entity_type="loan_application",
            entity_id=app.application_number,
        )

    @action(detail=True, methods=["post"], permission_classes=[IsApprovingOfficerOrAdmin])
    @transaction.atomic
    def approve(self, request, pk=None):
        app = LoanApplication.objects.select_for_update().get(pk=pk)
        if app.status != "PENDING_REVIEW":
            return Response({"error": "Application already reviewed."}, status=409)

        quote = calculate_flat_loan_quote(
            app.requested_amount,
            app.product.interest_rate_pct,
            app.product.term_weeks,
            app.product.processing_fee_pct,
        )
        app.status = "APPROVED"
        app.reviewed_by = request.user
        app.reviewed_at = timezone.now()
        app.save(update_fields=["status", "reviewed_by", "reviewed_at"])

        loan = Loan.objects.create(
            loan_number=f"LN-{app.id:05d}",
            member=app.member,
            branch=app.branch,
            principal_amount=quote["principal_amount"],
            interest_rate_pct=quote["interest_rate_pct"],
            interest_amount=quote["interest_amount"],
            total_payable=quote["total_payable"],
            term_weeks=app.product.term_weeks,
            weekly_installment=quote["weekly_installment"],
            outstanding_balance=quote["total_payable"],
            status="READY_FOR_DISBURSEMENT",
        )
        AuditLog.record(
            actor=request.user,
            action="LOAN_APPLICATION_APPROVED",
            entity_type="loan",
            entity_id=loan.loan_number,
        )
        return Response({"loan_number": loan.loan_number})


router = DefaultRouter()
router.register("", LoanApplicationViewSet, basename="loan-applications")
urlpatterns = [path("", include(router.urls))]
