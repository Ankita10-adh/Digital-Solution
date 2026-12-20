from django.db.models import Count, F, Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.core.permissions import IsDashboardUser

from .models import BlogCategory, BlogPost, Tag
from .serializers import (
    BlogCategorySerializer, PostAdminSerializer, PostDetailSerializer, PostListSerializer, TagSerializer,
)


class PublicPostViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/blog/posts/?search=django&category__slug=tech&tags__slug=python"""

    queryset = BlogPost.objects.filter(status="published").select_related("category", "author").prefetch_related("tags")
    lookup_field = "slug"
    filterset_fields = ["category__slug", "tags__slug"]
    search_fields = ["title", "excerpt", "content"]
    ordering_fields = ["published_at", "views"]

    def get_serializer_class(self):
        return PostDetailSerializer if self.action == "retrieve" else PostListSerializer

    def retrieve(self, request, *args, **kwargs):
        obj = self.get_object()
        BlogPost.objects.filter(pk=obj.pk).update(views=F("views") + 1)
        obj.views += 1
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["get"])
    def related(self, request, slug=None):
        post = self.get_object()
        qs = self.get_queryset().exclude(pk=post.pk)
        qs = qs.filter(Q(category=post.category) | Q(tags__in=post.tags.all())).distinct()[:3]
        return Response(PostListSerializer(qs, many=True, context={"request": request}).data)


class PublicBlogCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = BlogCategorySerializer
    pagination_class = None

    def get_queryset(self):
        return BlogCategory.objects.annotate(post_count=Count("posts", filter=Q(posts__status="published")))


class PublicTagViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    pagination_class = None


class AdminPostViewSet(viewsets.ModelViewSet):
    queryset = BlogPost.objects.all().select_related("category", "author").prefetch_related("tags")
    serializer_class = PostAdminSerializer
    permission_classes = [IsDashboardUser]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    search_fields = ["title", "excerpt"]
    filterset_fields = ["status", "category"]

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class AdminBlogCategoryViewSet(viewsets.ModelViewSet):
    queryset = BlogCategory.objects.all()
    serializer_class = BlogCategorySerializer
    permission_classes = [IsDashboardUser]
    pagination_class = None


class AdminTagViewSet(viewsets.ModelViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    permission_classes = [IsDashboardUser]
    pagination_class = None
