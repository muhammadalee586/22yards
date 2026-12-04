from dj_rest_auth.registration.views import RegisterView
from dj_rest_auth.views import PasswordResetView
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import CustomTokenObtainPairSerializer


class CustomTokenObtainPairView(TokenObtainPairView):
    """JWT login endpoint with brute-force scope throttling."""

    serializer_class = CustomTokenObtainPairSerializer
    throttle_scope = 'login'


class ThrottledRegisterView(RegisterView):
    """Registration endpoint with dedicated rate limiting."""

    throttle_scope = 'register'


class ThrottledPasswordResetView(PasswordResetView):
    """Password reset request endpoint with dedicated rate limiting."""

    throttle_scope = 'password_reset'
