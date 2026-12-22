from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.audit_logs.models import AuditLog
from common.permissions import IsAdministrator
from .models import User
from .serializers import RegisterSerializer, UserSerializer


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        AuditLog.record(
            actor=user,
            action="USER_REGISTERED",
            entity_type="user",
            entity_id=str(user.id),
            metadata={"role": user.role},
        )
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class TwoFactorSetupView(APIView):
    def post(self, request):
        secret, uri = request.user.enroll_totp()
        AuditLog.record(
            actor=request.user,
            action="AUTH_2FA_SETUP_INITIATED",
            entity_type="user",
            entity_id=str(request.user.id),
        )
        return Response({"secret": secret, "otpauth_uri": uri})


class TwoFactorVerifyView(APIView):
    def post(self, request):
        code = str(request.data.get("code", ""))
        if not request.user.verify_totp(code):
            return Response({"error": "Invalid 6-digit TOTP code."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.two_factor_enabled = True
        request.user.save(update_fields=["two_factor_enabled"])
        AuditLog.record(
            actor=request.user,
            action="AUTH_2FA_ENABLED",
            entity_type="user",
            entity_id=str(request.user.id),
        )
        return Response({"two_factor_enabled": True})


class UserManagementViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related("branch").order_by("id")
    serializer_class = UserSerializer
    permission_classes = [IsAdministrator]

    def perform_update(self, serializer):
        user = serializer.save()
        AuditLog.record(
            actor=self.request.user,
            action="ADMIN_USER_UPDATED",
            entity_type="user",
            entity_id=str(user.id),
            metadata={"role": user.role, "is_active": user.is_active},
        )
