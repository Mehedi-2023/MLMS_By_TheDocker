from rest_framework import serializers

from .models import LoanProduct


class LoanProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoanProduct
        fields = "__all__"
        read_only_fields = ["interest_method"]
        extra_kwargs = {
            "interest_rate_pct": {"min_value": 0},
            "processing_fee_pct": {"min_value": 0, "max_value": 100},
            "term_weeks": {"min_value": 1, "max_value": 520},
            "min_amount": {"min_value": 1},
        }

    def validate(self, attrs):
        minimum = attrs.get("min_amount", getattr(self.instance, "min_amount", None))
        maximum = attrs.get("max_amount", getattr(self.instance, "max_amount", None))
        if maximum < minimum:
            raise serializers.ValidationError({"max_amount": "Must not be lower than the minimum amount."})
        return attrs
