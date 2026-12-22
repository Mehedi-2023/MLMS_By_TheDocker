from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.routers import DefaultRouter
from apps.audit_logs.models import AuditLog
from common.permissions import HasRolePermission
from common.utilities import decrypt_pii
from .models import Member


class MemberSerializer(serializers.ModelSerializer):
    national_id = serializers.CharField(write_only=True)
    phone = serializers.CharField(write_only=True)
    address = serializers.CharField(write_only=True)
    decrypted_national_id = serializers.SerializerMethodField()

    class Meta:
        model = Member
        fields = [
            "id",
            "member_code",
            "full_name",
            "email",
            "occupation",
            "monthly_income",
            "branch",
            "kyc_status",
            "savings_balance",
            "national_id",
            "phone",
            "address",
            "decrypted_national_id",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def get_decrypted_national_id(self, obj):
        request = self.context.get("request")
        if request and request.user.role in ("Administrator", "Loan Officer", "Approving Officer"):
            raw = decrypt_pii(obj.national_id_encrypted)
            return raw
        return "****"

    def create(self, validated_data):
        nid = validated_data.pop("national_id")
        phone = validated_data.pop("phone")
        address = validated_data.pop("address")
        member = Member(**validated_data)
        member.set_pii(nid, phone, address)
        member.save()
        return member


class MemberViewSet(viewsets.ModelViewSet):
    queryset = Member.objects.select_related("branch").order_by("-id")
    serializer_class = MemberSerializer
    allowed_roles = ("Administrator", "Loan Officer", "Approving Officer", "Field Officer")
    permission_classes = [HasRolePermission]

    def perform_create(self, serializer):
        member = serializer.save(assigned_field_officer=self.request.user)
        AuditLog.record(
            actor=self.request.user,
            action="MEMBER_ONBOARDED_ENCRYPTED",
            entity_type="member",
            entity_id=member.member_code,
        )


router = DefaultRouter()
router.register("", MemberViewSet, basename="members")
urlpatterns = [path("", include(router.urls))]
