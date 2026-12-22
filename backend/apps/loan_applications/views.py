from drf_spectacular.utils import extend_schema
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.loan_products.models import LoanProduct
from apps.loans.models import Loan
from apps.loans.serializers import LoanSerializer
from apps.members.models import Member
from apps.organization.models import Branch
from common.permissions import ADMIN, APPROVER, LOAN_OFFICER, STAFF_ROLES, HasRolePermission, IsBorrower
from common.scoping import BranchScopedMixin, ensure_branch_access

from .models import LoanApplication
from .serializers import (
    ApproveSerializer,
    BorrowerApplicationListSerializer,
    BorrowerApplicationSerializer,
    BorrowerOverviewSerializer,
    CatalogSerializer,
    LoanApplicationSerializer,
    RejectSerializer,
)
from .services import approve_application, reject_application, submit_application, submit_borrower_application


class LoanApplicationViewSet(
    BranchScopedMixin,
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    queryset = LoanApplication.objects.select_related(
        "member", "product", "branch", "submitted_by", "reviewed_by"
    ).order_by("-id")
    serializer_class = LoanApplicationSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = {
        "list": STAFF_ROLES,
        "retrieve": STAFF_ROLES,
        "create": (ADMIN, LOAN_OFFICER),
        "approve": (ADMIN, APPROVER),
        "reject": (ADMIN, APPROVER),
    }
    filterset_fields = ["status", "branch", "member", "product"]
    search_fields = ["application_number", "member__full_name", "member__member_code"]

    def perform_create(self, serializer):
        ensure_branch_access(self.request.user, serializer.validated_data["member"].branch)
        serializer.instance = submit_application(actor=self.request.user, **serializer.validated_data)

    @extend_schema(request=ApproveSerializer, responses=LoanSerializer)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        serializer = ApproveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        loan = approve_application(
            application_id=self.get_object().pk, notes=serializer.validated_data["review_notes"], actor=request.user
        )
        return Response(LoanSerializer(loan).data)

    @extend_schema(request=RejectSerializer, responses=LoanApplicationSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        serializer = RejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        application = reject_application(
            application_id=self.get_object().pk, notes=serializer.validated_data["review_notes"], actor=request.user
        )
        return Response(self.get_serializer(application).data)


class PublicCatalogView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_scope = "public"

    @extend_schema(responses=CatalogSerializer)
    def get(self, request):
        catalog = {
            "products": LoanProduct.objects.filter(is_active=True).order_by("min_amount"),
            "branches": Branch.objects.order_by("id"),
        }
        return Response(CatalogSerializer(catalog).data)


class BorrowerOverviewView(APIView):
    """The signed-in borrower's own profile, applications and loans."""

    permission_classes = [IsBorrower]

    @extend_schema(responses=BorrowerOverviewSerializer)
    def get(self, request):
        member = Member.objects.filter(user=request.user).first()
        overview = {
            "member": member,
            "applications": LoanApplication.objects.none(),
            "loans": Loan.objects.none(),
        }
        if member:
            overview["applications"] = member.loanapplication_set.select_related("product", "branch").order_by("-id")
            overview["loans"] = member.loans.select_related("product", "branch").order_by("-id")
        return Response(BorrowerOverviewSerializer(overview).data)


class BorrowerApplicationView(APIView):
    permission_classes = [IsBorrower]

    @extend_schema(request=BorrowerApplicationSerializer, responses={201: BorrowerApplicationListSerializer})
    def post(self, request):
        serializer = BorrowerApplicationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        pii = {name: data.pop(name) for name in ("national_id", "phone", "address") if name in data}
        application = submit_borrower_application(
            user=request.user,
            branch=data.pop("branch") or request.user.branch,
            pii=pii if len(pii) == 3 else None,
            profile={"occupation": data.pop("occupation"), "monthly_income": data.pop("monthly_income")},
            **data,
        )
        return Response(BorrowerApplicationListSerializer(application).data, status=status.HTTP_201_CREATED)
