from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated, SAFE_METHODS
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.core.notify import notify, staff_inbox
from apps.core.permissions import IsDashboardUser

from .models import RequestMessage, ServiceRequest
from .serializers import AdminRequestSerializer, MessageSerializer, RequestSerializer, StaffMessageSerializer

User = get_user_model()


def portal_url(req):
    return f"{settings.FRONTEND_URL}/portal/requests/{req.pk}"


class CustomerRequestViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Everything here is scoped to the signed-in customer's OWN requests. Other people's ids simply 404."""

    serializer_class = RequestSerializer
    permission_classes = [IsAuthenticated]
    throttle_scope = "portal_write"
    filterset_fields = ["status"]
    search_fields = ["reference", "title"]
    pagination_class = None

    def get_throttles(self):
        if self.request.method in SAFE_METHODS:
            return super().get_throttles()
        return [ScopedRateThrottle()]

    def get_queryset(self):
        return ServiceRequest.objects.filter(customer=self.request.user).select_related("service", "assigned_to")

    def perform_create(self, serializer):
        req = serializer.save(customer=self.request.user)
        notify(
            f"New service request {req.reference}: {req.title}",
            f"{req.customer.display_name()} <{req.customer.email}> requested {req.service or 'a service'}.\n\n{req.description}\n\nOpen: {settings.FRONTEND_URL}/admin/requests",
            staff_inbox(),
        )
        notify(
            f"We received your request {req.reference}",
            f"Hi {req.customer.first_name or 'there'},\n\nThanks for your request \"{req.title}\". We'll review it and reply within two working days.\nTrack it here: {portal_url(req)}\n\n- Digital Solutions",
            req.customer.email,
        )

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        req = self.get_object()
        if req.status not in ServiceRequest.CUSTOMER_CANCELLABLE:
            return Response({"detail": "This request is already underway. Message the team to change it."}, status=status.HTTP_400_BAD_REQUEST)
        req.status = ServiceRequest.Status.CANCELLED
        req.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(req).data)

    @action(detail=True, methods=["get", "post"])
    def messages(self, request, pk=None):
        req = self.get_object()
        if request.method == "GET":
            qs = req.messages.filter(is_internal=False).select_related("author")
            return Response(MessageSerializer(qs, many=True).data)
        if req.status == ServiceRequest.Status.CANCELLED:
            return Response({"detail": "This request was cancelled. Start a new one to continue."}, status=status.HTTP_400_BAD_REQUEST)
        s = MessageSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        msg = RequestMessage.objects.create(request=req, author=request.user, body=s.validated_data["body"])
        notify(f"New message on {req.reference}", f"{request.user.display_name()} wrote:\n\n{msg.body}\n\nOpen: {settings.FRONTEND_URL}/admin/requests", staff_inbox())
        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class AdminRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminRequestSerializer
    permission_classes = [IsDashboardUser]
    filterset_fields = ["status", "assigned_to", "service"]
    search_fields = ["reference", "title", "customer__email", "customer__first_name", "customer__last_name"]
    http_method_names = ["get", "patch", "post", "delete", "head", "options"]

    def get_queryset(self):
        return ServiceRequest.objects.select_related("customer", "service", "assigned_to")

    def perform_update(self, serializer):
        old_status = serializer.instance.status
        req = serializer.save()
        if req.status != old_status:
            extra = f"\n\nQuote: NPR {req.quote_amount:,.0f}\n{req.quote_note}" if req.status == "quoted" and req.quote_amount else ""
            notify(
                f"Update on {req.reference}: {req.get_status_display()}",
                f"Hi {req.customer.first_name or 'there'},\n\nYour request \"{req.title}\" is now: {req.get_status_display()}.{extra}\n\nDetails: {portal_url(req)}\n\n- Digital Solutions",
                req.customer.email,
            )

    @action(detail=True, methods=["get", "post"])
    def messages(self, request, pk=None):
        req = self.get_object()
        if request.method == "GET":
            return Response(StaffMessageSerializer(req.messages.select_related("author"), many=True).data)
        s = StaffMessageSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        msg = RequestMessage.objects.create(
            request=req, author=request.user, body=s.validated_data["body"], is_internal=s.validated_data.get("is_internal", False)
        )
        if not msg.is_internal:
            notify(
                f"New reply on {req.reference}",
                f"Hi {req.customer.first_name or 'there'},\n\n{request.user.display_name()} replied:\n\n{msg.body}\n\nRead and respond: {portal_url(req)}\n\n- Digital Solutions",
                req.customer.email,
            )
        return Response(StaffMessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class StaffListViewSet(viewsets.ReadOnlyModelViewSet):
    """Staff members a request can be assigned to."""

    permission_classes = [IsDashboardUser]
    pagination_class = None

    def get_queryset(self):
        return User.objects.filter(is_active=True).filter(Q(is_superuser=True) | Q(role__in=["admin", "editor"])).order_by("first_name", "username")

    def list(self, request, *args, **kwargs):
        return Response([{"id": u.id, "name": u.display_name()} for u in self.get_queryset()])
