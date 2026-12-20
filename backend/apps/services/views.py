from rest_framework import viewsets

from apps.core.mixins import ReorderMixin
from apps.core.permissions import IsDashboardUser

from .models import Service
from .serializers import ServiceSerializer


class PublicServiceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Service.objects.filter(is_active=True)
    serializer_class = ServiceSerializer
    lookup_field = "slug"
    pagination_class = None


class AdminServiceViewSet(ReorderMixin, viewsets.ModelViewSet):
    queryset = Service.objects.all()
    serializer_class = ServiceSerializer
    permission_classes = [IsDashboardUser]
    search_fields = ["title", "short_description"]
    pagination_class = None
