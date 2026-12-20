from rest_framework import viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.core.permissions import IsDashboardUser

from .models import Project, ProjectCategory, ProjectImage, Technology
from .serializers import (
    ProjectAdminSerializer, ProjectCategorySerializer, ProjectDetailSerializer,
    ProjectImageSerializer, ProjectListSerializer, TechnologySerializer,
)


class PublicProjectViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Project.objects.filter(is_published=True).select_related("category").prefetch_related("technologies", "images")
    lookup_field = "slug"
    filterset_fields = ["category__slug", "is_featured", "technologies__name"]
    search_fields = ["title", "summary", "technologies__name"]
    ordering_fields = ["completed_on", "created_at"]

    def get_serializer_class(self):
        return ProjectDetailSerializer if self.action == "retrieve" else ProjectListSerializer


class PublicProjectCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ProjectCategory.objects.all()
    serializer_class = ProjectCategorySerializer
    pagination_class = None


class AdminProjectViewSet(viewsets.ModelViewSet):
    queryset = Project.objects.all().select_related("category").prefetch_related("technologies", "images")
    serializer_class = ProjectAdminSerializer
    permission_classes = [IsDashboardUser]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    search_fields = ["title", "summary", "client"]
    filterset_fields = ["category", "is_featured", "is_published"]


class AdminProjectImageViewSet(viewsets.ModelViewSet):
    queryset = ProjectImage.objects.all()
    serializer_class = ProjectImageSerializer
    permission_classes = [IsDashboardUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = ["project"]
    pagination_class = None


class AdminProjectCategoryViewSet(viewsets.ModelViewSet):
    queryset = ProjectCategory.objects.all()
    serializer_class = ProjectCategorySerializer
    permission_classes = [IsDashboardUser]
    pagination_class = None


class AdminTechnologyViewSet(viewsets.ModelViewSet):
    queryset = Technology.objects.all()
    serializer_class = TechnologySerializer
    permission_classes = [IsDashboardUser]
    pagination_class = None
