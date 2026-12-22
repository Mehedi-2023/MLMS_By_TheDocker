from decimal import Decimal

from django.db.models import Count, DecimalField, Q, Sum
from django.db.models.functions import Coalesce
from drf_spectacular.utils import extend_schema
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.audit_logs.services import record_audit
from apps.loans.models import OPEN_STATUSES
from common.permissions import ADMIN, APPROVER, FIELD_OFFICER, LOAN_OFFICER, STAFF_ROLES, HasRolePermission
from common.scoping import BranchScopedMixin, ensure_branch_access

from .models import KycStatus, Member
from .serializers import KycReviewSerializer, LinkAccountSerializer, MemberPiiSerializer, MemberSerializer
from .services import create_member, link_borrower_account, review_kyc, update_member

OPEN_LOANS = Q(loans__status__in=OPEN_STATUSES)


class MemberViewSet(BranchScopedMixin, viewsets.ModelViewSet):
    queryset = (
        Member.objects.select_related("branch", "assigned_field_officer")
        .annotate(
            active_loans_count=Count("loans", filter=OPEN_LOANS),
            total_outstanding=Coalesce(
                Sum("loans__outstanding_balance", filter=OPEN_LOANS),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=16, decimal_places=2),
            ),
        )
        .order_by("-id")
    )
    serializer_class = MemberSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": STAFF_ROLES,
        "retrieve": STAFF_ROLES,
        "create": (ADMIN, LOAN_OFFICER, FIELD_OFFICER),
        "partial_update": (ADMIN, LOAN_OFFICER),
        "pii": (ADMIN, LOAN_OFFICER, APPROVER),
        "review_kyc": (ADMIN, LOAN_OFFICER, APPROVER),
        "link_account": (ADMIN, LOAN_OFFICER),
    }
    http_method_names = ["get", "post", "patch", "head", "options"]
    filterset_fields = ["branch", "kyc_status", "assigned_field_officer"]
    search_fields = ["member_code", "full_name", "email"]

    def perform_create(self, serializer):
        values, pii = serializer.split_pii()
        ensure_branch_access(self.request.user, values["branch"])
        values.setdefault("assigned_field_officer", self.request.user)
        serializer.instance = create_member(
            actor=self.request.user, pii=pii, kyc_status=KycStatus.VERIFIED, **values
        )

    def perform_update(self, serializer):
        values, pii = serializer.split_pii()
        ensure_branch_access(self.request.user, values.get("branch", serializer.instance.branch))
        serializer.instance = update_member(
            member=serializer.instance, actor=self.request.user, pii=pii, **values
        )

    @extend_schema(responses=MemberPiiSerializer)
    @action(detail=True, methods=["get"])
    def pii(self, request, pk=None):
        """Full personal data for one member. Every view is audited."""
        member = self.get_object()
        record_audit(
            actor=request.user, action="MEMBER_PII_VIEWED", entity_type="member", entity_id=member.member_code
        )
        return Response(member.get_pii())

    @extend_schema(request=KycReviewSerializer, responses=MemberSerializer)
    @action(detail=True, methods=["post"], url_path="kyc-review")
    def review_kyc(self, request, pk=None):
        serializer = KycReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        member = review_kyc(member=self.get_object(), actor=request.user, **serializer.validated_data)
        return Response(self.get_serializer(member).data)

    @extend_schema(request=LinkAccountSerializer, responses=MemberSerializer)
    @action(detail=True, methods=["post"], url_path="link-account")
    def link_account(self, request, pk=None):
        serializer = LinkAccountSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        member = link_borrower_account(member=self.get_object(), actor=request.user, **serializer.validated_data)
        return Response(self.get_serializer(member).data)
