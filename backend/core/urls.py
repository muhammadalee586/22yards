from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from django.views.generic import RedirectView
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from accounts.views import (
    CustomTokenObtainPairView,
    ThrottledPasswordResetView,
    ThrottledRegisterView,
)
from bookings.views import BookingViewSet, ReviewViewSet
from core.views import HealthCheckView
from courts.views import CourtViewSet
from shop.views import CategoryViewSet, OrderViewSet, ProductViewSet

router = DefaultRouter()
router.register(r'courts', CourtViewSet)
router.register(r'bookings', BookingViewSet)
router.register(r'reviews', ReviewViewSet)
router.register(r'categories', CategoryViewSet)
router.register(r'products', ProductViewSet)
router.register(r'orders', OrderViewSet)

urlpatterns = [
    path(settings.ADMIN_URL, admin.site.urls),
    path('api/health/', HealthCheckView.as_view(), name='health_check'),
    path('api/auth/login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path(
        'password-reset/confirm/<str:uidb64>/<str:token>/',
        RedirectView.as_view(
            url=f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:3000').rstrip('/')}/reset-password/confirm?uid=%(uidb64)s&token=%(token)s",
            permanent=False,
        ),
        name='password_reset_confirm',
    ),
    path('api/auth/password/reset/', ThrottledPasswordResetView.as_view(), name='rest_password_reset'),
    path('api/auth/registration/', ThrottledRegisterView.as_view(), name='rest_register'),
    path('api/auth/', include('dj_rest_auth.urls')),
    path('api/auth/registration/', include('dj_rest_auth.registration.urls')),
    path('api/', include(router.urls)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
