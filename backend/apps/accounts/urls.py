from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    CurrentSessionView,
    LoginView,
    LogoutView,
    MeView,
    RegisterView,
    SessionViewSet,
    UserManagementViewSet,
)

router = DefaultRouter()
router.register("users", UserManagementViewSet, basename="users")
router.register("sessions", SessionViewSet, basename="sessions")

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("session/", CurrentSessionView.as_view(), name="current_session"),
    path("me/", MeView.as_view(), name="me"),
    path("", include(router.urls)),
]
