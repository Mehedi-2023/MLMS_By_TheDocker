from rest_framework import serializers

from .models import CashDrawerSession


class CashDrawerSerializer(serializers.ModelSerializer):
    class Meta:
        model = CashDrawerSession
        fields = "__all__"
