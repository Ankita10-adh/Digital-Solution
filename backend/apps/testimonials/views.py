from rest_framework import viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.core.mixins import ReorderMixin
from apps.core.permissions import IsDashboardUser

from .models import Testimonial
from .serializers import TestimonialSerializer


class PublicTestimonialViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Testimonial.objects.filter(is_published=True)
    serializer_class = TestimonialSerializer
    pagination_class = None


class AdminTestimonialViewSet(ReorderMixin, viewsets.ModelViewSet):
    queryset = Testimonial.objects.all()
    serializer_class = TestimonialSerializer
    permission_classes = [IsDashboardUser]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    pagination_class = None
