from rest_framework import viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.core.mixins import ReorderMixin
from apps.core.permissions import IsDashboardUser

from .models import TeamMember
from .serializers import TeamMemberSerializer


class PublicTeamViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = TeamMember.objects.filter(is_active=True)
    serializer_class = TeamMemberSerializer
    pagination_class = None


class AdminTeamViewSet(ReorderMixin, viewsets.ModelViewSet):
    queryset = TeamMember.objects.all()
    serializer_class = TeamMemberSerializer
    permission_classes = [IsDashboardUser]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    search_fields = ["name", "role"]
    pagination_class = None
