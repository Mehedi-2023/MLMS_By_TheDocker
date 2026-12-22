from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import RegisterView, TwoFactorSetupView, TwoFactorVerifyView, UserManagementViewSet

router = DefaultRouter()
router.register("users", UserManagementViewSet, basename="users")

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("2fa/setup/", TwoFactorSetupView.as_view(), name="two_factor_setup"),
    path("2fa/verify/", TwoFactorVerifyView.as_view(), name="two_factor_verify"),
    path("", include(router.urls)),
]
