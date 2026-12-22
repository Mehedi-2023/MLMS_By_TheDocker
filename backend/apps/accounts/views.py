from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit_logs.services import record_audit
from common.permissions import ADMIN, HasRolePermission, IsSignedIn

from . import services
from .authentication import SessionTokenAuthentication
from .cookies import clear_session_cookie, set_session_cookie
from .models import User, UserSession
from .serializers import (
    CurrentSessionSerializer,
    LoginSerializer,
    RegisterSerializer,
    SessionTokenSerializer,
    StaffCreateSerializer,
    StaffUpdateSerializer,
    UserSerializer,
    UserSessionSerializer,
)


def _validated(serializer_class, request) -> dict:
    serializer = serializer_class(data=request.data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def _signed_in(request, issued: services.IssuedSession, status_code: int = status.HTTP_200_OK) -> Response:
    payload = {
        "token": issued.token,
        "expires_at": issued.session.expires_at,
        "user": UserSerializer(issued.session.user).data,
    }
    response = Response(payload, status=status_code)
    set_session_cookie(request, response, issued.token)
    return response


class PublicAuthView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def get_authenticate_header(self, request):
        return "Bearer"  # Without it DRF would turn failed sign-ins from 401 into 403.


class RegisterView(PublicAuthView):
    @extend_schema(request=RegisterSerializer, responses={201: SessionTokenSerializer})
    def post(self, request):
        data = _validated(RegisterSerializer, request)
        issued = services.register_borrower(**data, user_agent=request.headers.get("User-Agent", ""))
        return _signed_in(request, issued, status.HTTP_201_CREATED)


class LoginView(PublicAuthView):
    @extend_schema(request=LoginSerializer, responses=SessionTokenSerializer)
    def post(self, request):
        data = _validated(LoginSerializer, request)
        issued = services.sign_in(**data, user_agent=request.headers.get("User-Agent", ""))
        return _signed_in(request, issued)


class CurrentSessionView(APIView):
    """Who is signed in, asked when the website opens. Visitors get `user: null` instead of an error."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    @extend_schema(responses=CurrentSessionSerializer)
    def get(self, request):
        try:
            resumed = SessionTokenAuthentication().authenticate(request)
        except AuthenticationFailed:
            response = Response({"user": None})
            clear_session_cookie(response)
            return response
        return Response({"user": UserSerializer(resumed[0]).data if resumed else None})


class AccountView(APIView):
    """Open to every signed-in account, borrowers included."""

    permission_classes = [IsSignedIn]


class MeView(AccountView):
    @extend_schema(responses=UserSerializer)
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class LogoutView(AccountView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        UserSession.objects.filter(pk=request.auth.pk).update(revoked_at=timezone.now())
        record_audit(
            actor=request.user, action="AUTH_LOGOUT", entity_type="session", entity_id=request.auth.pk
        )
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_session_cookie(response)
        return response


class SessionViewSet(mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """The caller's own active sessions. DELETE signs that device out."""

    queryset = UserSession.objects.none()
    serializer_class = UserSessionSerializer
    permission_classes = [IsSignedIn]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return UserSession.objects.none()
        return self.request.user.sessions.filter(
            revoked_at__isnull=True, expires_at__gt=timezone.now()
        ).order_by("-created_at")

    def perform_destroy(self, instance):
        instance.revoked_at = timezone.now()
        instance.save(update_fields=["revoked_at"])
        record_audit(
            actor=self.request.user, action="SESSION_REVOKED", entity_type="session", entity_id=instance.pk
        )


class UserManagementViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    """Accounts are suspended rather than deleted, so history keeps its author."""

    queryset = User.objects.select_related("branch").order_by("id")
    serializer_class = UserSerializer
    permission_classes = [HasRolePermission]
    allowed_roles = (ADMIN,)
    filterset_fields = ["role", "branch", "is_active"]
    search_fields = ["email", "full_name"]

    @extend_schema(request=StaffCreateSerializer, responses={201: UserSerializer})
    def create(self, request):
        user = services.create_staff_user(actor=request.user, **_validated(StaffCreateSerializer, request))
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=StaffUpdateSerializer, responses=UserSerializer)
    def partial_update(self, request, pk=None):
        target = self.get_object()
        serializer = StaffUpdateSerializer(target, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = services.update_staff_user(target=target, actor=request.user, **serializer.validated_data)
        return Response(UserSerializer(user).data)
