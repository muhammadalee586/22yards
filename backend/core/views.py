import logging

from django.db import DatabaseError, connection
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)


class HealthCheckView(APIView):
    """Database-backed readiness endpoint for container and load balancer probes."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
                cursor.fetchone()
            return Response({'status': 'ok'}, status=status.HTTP_200_OK)
        except DatabaseError:
            logger.exception('Health check database probe failed')
            return Response({'status': 'error'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
