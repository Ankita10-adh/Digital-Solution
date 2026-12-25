from decimal import Decimal

from django.db import connection
from django.db.models import Sum
from django.middleware.csrf import get_token
from rest_framework import viewsets
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.blog.models import BlogPost
from apps.inquiries.models import Inquiry
from apps.portal.models import Payment, ServiceRequest
from apps.portfolio.models import Project
from apps.services.models import Service
from apps.team.models import TeamMember
from apps.testimonials.models import Testimonial

from .mixins import ReorderMixin
from .models import FAQ, SiteSettings, Stat, Value
from .permissions import IsDashboardUser
from .serializers import FAQSerializer, SiteSettingsSerializer, StatSerializer, ValueSerializer


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([])
def health(request):
    """For uptime monitors / load balancers / platform health checks."""
    connection.ensure_connection()
    return Response({"status": "ok"})


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def csrf(request):
    """React calls this once on load; the CSRF token is then sent back in X-CSRFToken."""
    return Response({"csrfToken": get_token(request)})


class PublicSettingsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        data = SiteSettingsSerializer(SiteSettings.load(), context={"request": request}).data
        data["values"] = ValueSerializer(Value.objects.all(), many=True).data
        data["stats"] = StatSerializer(Stat.objects.all(), many=True).data
        return Response(data)


class PublicFAQViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = FAQ.objects.filter(is_active=True)
    serializer_class = FAQSerializer
    pagination_class = None


class AdminFAQViewSet(ReorderMixin, viewsets.ModelViewSet):
    queryset = FAQ.objects.all()
    serializer_class = FAQSerializer
    permission_classes = [IsDashboardUser]
    pagination_class = None


class AdminStatViewSet(ReorderMixin, viewsets.ModelViewSet):
    queryset = Stat.objects.all()
    serializer_class = StatSerializer
    permission_classes = [IsDashboardUser]
    pagination_class = None


class AdminSettingsView(APIView):
    permission_classes = [IsDashboardUser]

    def get(self, request):
        return Response(SiteSettingsSerializer(SiteSettings.load(), context={"request": request}).data)

    def patch(self, request):
        s = SiteSettingsSerializer(SiteSettings.load(), data=request.data, partial=True, context={"request": request})
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)


class AdminValueViewSet(ReorderMixin, viewsets.ModelViewSet):
    queryset = Value.objects.all()
    serializer_class = ValueSerializer
    permission_classes = [IsDashboardUser]
    pagination_class = None


class DashboardStatsView(APIView):
    permission_classes = [IsDashboardUser]

    def get(self, request):
        recent = Inquiry.objects.order_by("-created_at")[:5].values("id", "name", "subject", "status", "created_at")
        completed_qs = ServiceRequest.objects.filter(status="completed", quote_amount__gt=0).prefetch_related("payments")
        unpaid_completed = sum(1 for r in completed_qs if r.payment_summary()["payment_status"] != "paid")
        paid_total = Payment.objects.filter(status=Payment.Status.PAID).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        return Response(
            {
                "services": Service.objects.count(),
                "projects": Project.objects.count(),
                "posts": {
                    "total": BlogPost.objects.count(),
                    "published": BlogPost.objects.filter(status="published").count(),
                    "drafts": BlogPost.objects.filter(status="draft").count(),
                },
                "team_members": TeamMember.objects.count(),
                "testimonials": Testimonial.objects.count(),
                "requests": {
                    "total": ServiceRequest.objects.count(),
                    "new": ServiceRequest.objects.filter(status="submitted").count(),
                    "active": ServiceRequest.objects.filter(status__in=["in_review", "quoted", "in_progress"]).count(),
                },
                "payments": {
                    "pending": Payment.objects.filter(status=Payment.Status.PENDING).count(),
                    "paid_total": f"{paid_total:.2f}",
                    "unpaid_completed": unpaid_completed,
                },
                "inquiries": {
                    "total": Inquiry.objects.count(),
                    "new": Inquiry.objects.filter(status="new").count(),
                },
                "recent_inquiries": list(recent),
            }
        )
