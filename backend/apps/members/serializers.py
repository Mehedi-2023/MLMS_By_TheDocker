from rest_framework import serializers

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
