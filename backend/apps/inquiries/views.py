import csv
import logging

from django.conf import settings
from django.core.mail import send_mail
from django.http import HttpResponse
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny

from apps.core.permissions import IsDashboardUser

from .captcha import verify_turnstile
from .models import Inquiry
from .serializers import ContactSerializer, InquirySerializer

logger = logging.getLogger(__name__)


def client_ip(request):
    fwd = request.META.get("HTTP_X_FORWARDED_FOR")
    return fwd.split(",")[0].strip() if fwd else request.META.get("REMOTE_ADDR")


class ContactView(APIView):
    """POST /api/contact/  (public, rate limited, honeypot + optional Turnstile)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact"

    def post(self, request):
        ip = client_ip(request)
        serializer = ContactSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if not verify_turnstile(data.pop("captcha_token", ""), ip):
            return Response({"detail": "Captcha verification failed."}, status=status.HTTP_400_BAD_REQUEST)
        data.pop("website", None)
        inquiry = Inquiry.objects.create(**data, ip_address=ip, user_agent=request.META.get("HTTP_USER_AGENT", "")[:255])
        self._notify(inquiry)
        return Response({"detail": "Thanks! We'll get back to you soon."}, status=status.HTTP_201_CREATED)

    @staticmethod
    def _notify(inquiry):
        try:
            if settings.CONTACT_NOTIFY_EMAIL:
                send_mail(
                    f"New inquiry: {inquiry.subject}",
                    f"From: {inquiry.name} <{inquiry.email}>\nPhone: {inquiry.phone}\n\n{inquiry.message}",
                    settings.DEFAULT_FROM_EMAIL, [settings.CONTACT_NOTIFY_EMAIL],
                )
            send_mail(  # auto-reply
                "We received your message",
                f"Hi {inquiry.name},\n\nThanks for contacting us. We'll reply as soon as we can.\n\n- Digital Solutions",
                settings.DEFAULT_FROM_EMAIL, [inquiry.email],
            )
        except Exception:  # a mail problem must never lose the inquiry
            logger.exception("Could not send inquiry emails")


def _safe_cell(value):
    """Prevents CSV/Excel formula injection from user-submitted text."""
    value = "" if value is None else str(value)
    return "'" + value if value[:1] in ("=", "+", "-", "@") else value


class AdminInquiryViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                          mixins.DestroyModelMixin, viewsets.GenericViewSet):
    queryset = Inquiry.objects.all()
    serializer_class = InquirySerializer
    permission_classes = [IsDashboardUser]
    filterset_fields = ["status"]
    search_fields = ["name", "email", "subject", "message"]

    def retrieve(self, request, *args, **kwargs):
        obj = self.get_object()
        if obj.status == Inquiry.Status.NEW:  # opening it marks it as read
            obj.status = Inquiry.Status.READ
            obj.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(obj).data)

    @action(detail=False, methods=["get"], url_path="export")
    def export_csv(self, request):
        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="inquiries.csv"'
        writer = csv.writer(response)
        writer.writerow(["Date", "Name", "Email", "Phone", "Subject", "Message", "Status"])
        for i in self.filter_queryset(self.get_queryset()):
            writer.writerow([i.created_at.isoformat(), *map(_safe_cell, (i.name, i.email, i.phone, i.subject, i.message, i.status))])
        return response
