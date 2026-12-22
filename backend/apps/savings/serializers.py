from rest_framework import serializers

from .models import SavingsTransaction


class SavingsTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavingsTransaction
        fields = "__all__"
