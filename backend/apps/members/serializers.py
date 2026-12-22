from rest_framework import serializers

from .models import KycStatus, Member


class MemberSerializer(serializers.ModelSerializer):
    """National ID, phone, address and bank account are write-only; responses carry masked values."""

    national_id = serializers.CharField(write_only=True, max_length=64)
    phone = serializers.CharField(write_only=True, max_length=32)
    address = serializers.CharField(write_only=True, max_length=500)
    bank_account = serializers.CharField(write_only=True, max_length=64, required=False, allow_blank=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    field_officer_name = serializers.CharField(
        source="assigned_field_officer.full_name", read_only=True, default=None
    )
    has_login = serializers.SerializerMethodField()
    active_loans_count = serializers.IntegerField(read_only=True, default=0)
    total_outstanding = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True, default=0)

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
            "branch_name",
            "assigned_field_officer",
            "field_officer_name",
            "kyc_status",
            "savings_balance",
            "national_id_masked",
            "phone_masked",
            "national_id",
            "phone",
            "address",
            "bank_account",
            "has_login",
            "active_loans_count",
            "total_outstanding",
            "created_at",
        ]
        read_only_fields = ["member_code", "kyc_status", "savings_balance", "national_id_masked", "phone_masked"]
        extra_kwargs = {"monthly_income": {"min_value": 0}}

    def get_has_login(self, obj) -> bool:
        return obj.user_id is not None

    def split_pii(self) -> tuple[dict, dict]:
        values = dict(self.validated_data)
        pii = {name: values.pop(name) for name in Member.PII_FIELDS if name in values}
        return values, pii


class MemberPiiSerializer(serializers.Serializer):
    national_id = serializers.CharField()
    phone = serializers.CharField()
    address = serializers.CharField()
    bank_account = serializers.CharField()


class KycReviewSerializer(serializers.Serializer):
    kyc_status = serializers.ChoiceField(choices=[KycStatus.VERIFIED, KycStatus.REJECTED])


class LinkAccountSerializer(serializers.Serializer):
    email = serializers.EmailField()
