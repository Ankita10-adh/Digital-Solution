from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated, SAFE_METHODS
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.core.notify import notify, staff_inbox
from apps.core.permissions import IsDashboardUser

from .models import Payment, RequestMessage, ServiceRequest
from .payments import DEMO_BANK_DETAILS, complete_sandbox_payment, initiate_gateway_payment, is_sandbox
from .serializers import (
    AdminPaymentSerializer, AdminRequestSerializer, MessageSerializer,
    PaymentCreateSerializer, PaymentSerializer, PaymentVerifySerializer,
    ReceiptUploadSerializer, RequestSerializer, SandboxCompleteSerializer, StaffMessageSerializer,
)

User = get_user_model()


def portal_url(req):
    return f"{settings.FRONTEND_URL.rstrip('/')}/portal/requests/{req.pk}"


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
        return (
            ServiceRequest.objects.filter(customer=self.request.user)
            .select_related("service", "assigned_to")
            .prefetch_related("payments")
        )

    def perform_create(self, serializer):
        req = serializer.save(customer=self.request.user)
        notify(
            f"New service request {req.reference}: {req.title}",
            f"{req.customer.display_name()} <{req.customer.email}> requested {req.service or 'a service'}.\n\n{req.description}\n\nOpen: {settings.FRONTEND_URL.rstrip('/')}/admin/requests",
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
        notify(f"New message on {req.reference}", f"{request.user.display_name()} wrote:\n\n{msg.body}\n\nOpen: {settings.FRONTEND_URL.rstrip('/')}/admin/requests", staff_inbox())
        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post"])
    def payments(self, request, pk=None):
        req = self.get_object()
        if request.method == "GET":
            qs = req.payments.select_related("request", "verified_by")
            return Response(PaymentSerializer(qs, many=True, context={"request": request}).data)

        with transaction.atomic():
            locked = ServiceRequest.objects.select_for_update().get(pk=req.pk, customer=request.user)
            s = PaymentCreateSerializer(data=request.data, context={"service_request": locked, "request": request})
            s.is_valid(raise_exception=True)
            data = s.validated_data
            method = data["method"]
            if method in Payment.GATEWAY_METHODS and not is_sandbox():
                return Response(
                    {"detail": "Live online gateway payments are not configured yet. Please use Cash or Bank transfer."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            payment = Payment.objects.create(
                request=locked,
                customer=request.user,
                method=method,
                kind=data["kind"],
                amount=data["amount"],
                status=Payment.Status.PENDING,
                transaction_id=data["transaction_id"],
                is_sandbox=(method in Payment.SANDBOX_METHODS and is_sandbox()),
                receipt=data.get("receipt"),
                customer_note=data["customer_note"],
            )
            sandbox_meta = initiate_gateway_payment(payment) if method in Payment.SANDBOX_METHODS else None

        if method not in Payment.GATEWAY_METHODS:
            notify(
                f"Payment submitted: {payment.reference} ({req.reference})",
                f"{request.user.display_name()} submitted a {payment.get_method_display()} {payment.get_kind_display().lower()} "
                f"of NPR {payment.amount:,.2f} for \"{req.title}\".\n"
                f"Status: Pending verification.\n\nReview: {settings.FRONTEND_URL.rstrip('/')}/admin/payments",
                staff_inbox(),
            )
            notify(
                f"Payment received for review: {payment.reference}",
                f"Hi {request.user.first_name or 'there'},\n\nWe recorded your {payment.get_method_display()} "
                f"payment of NPR {payment.amount:,.2f} for \"{req.title}\" ({req.reference}).\n"
                f"Our team will verify it shortly.\n\nTrack it here: {portal_url(req)}\n\n- Digital Solutions",
                request.user.email,
            )

        payload = {
            "payment": PaymentSerializer(payment, context={"request": request}).data,
            "payment_summary": ServiceRequest.objects.prefetch_related("payments").get(pk=req.pk).payment_summary(),
        }
        if sandbox_meta:
            payload["sandbox"] = sandbox_meta
        return Response(payload, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path=r"payments/(?P<payment_id>\d+)/sandbox-complete")
    def sandbox_complete(self, request, pk=None, payment_id=None):
        req = self.get_object()
        s = SandboxCompleteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        outcome = s.validated_data["outcome"]

        with transaction.atomic():
            locked = ServiceRequest.objects.select_for_update().get(pk=req.pk, customer=request.user)
            payment = get_object_or_404(Payment.objects.select_for_update(), pk=payment_id, request=locked)
            try:
                complete_sandbox_payment(payment, outcome)
            except ValueError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        refreshed = ServiceRequest.objects.prefetch_related("payments").get(pk=req.pk)
        if outcome == "success":
            summary = refreshed.payment_summary()
            notify(
                f"Sandbox payment confirmed: {payment.reference} ({req.reference})",
                f"{request.user.display_name()} completed a sandbox {payment.get_method_display()} "
                f"payment of NPR {payment.amount:,.2f} ({payment.transaction_id}) for \"{req.title}\".\n"
                f"Request payment status: {summary['payment_status_label']}.\n\nView: {settings.FRONTEND_URL.rstrip('/')}/admin/payments",
                staff_inbox(),
            )
            notify(
                f"Payment confirmed (Sandbox): {payment.reference}",
                f"Hi {request.user.first_name or 'there'},\n\nYour demo {payment.get_method_display()} payment of "
                f"NPR {payment.amount:,.2f} for \"{req.title}\" ({req.reference}) is confirmed.\n"
                f"Transaction ID: {payment.transaction_id}\n"
                f"Remaining balance: NPR {Decimal(summary['balance_due']):,.2f}\n\n"
                f"Note: This was a sandbox demo payment. No real money was charged.\n\n"
                f"Details: {portal_url(req)}\n\n- Digital Solutions",
                request.user.email,
            )

        return Response({
            "payment": PaymentSerializer(payment, context={"request": request}).data,
            "payment_summary": refreshed.payment_summary(),
        })

    @action(detail=True, methods=["post"], url_path=r"payments/(?P<payment_id>\d+)/receipt")
    def upload_receipt(self, request, pk=None, payment_id=None):
        req = self.get_object()
        payment = get_object_or_404(req.payments, pk=payment_id)
        if payment.status == Payment.Status.FAILED:
            return Response({"detail": "Cannot attach a receipt to a failed payment."}, status=status.HTTP_400_BAD_REQUEST)
        s = ReceiptUploadSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        payment.receipt = s.validated_data["receipt"]
        payment.save(update_fields=["receipt", "updated_at"])
        return Response(PaymentSerializer(payment, context={"request": request}).data)


class CustomerPaymentViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Customer's own payments across all service requests (Powers /portal/payments)."""

    serializer_class = PaymentSerializer
    permission_classes = [IsAuthenticated]
    filterset_fields = ["status", "method", "kind"]
    pagination_class = None

    def get_queryset(self):
        return Payment.objects.filter(customer=self.request.user).select_related("request", "verified_by")

    def list(self, request, *args, **kwargs):
        payments = self.filter_queryset(self.get_queryset())
        reqs = list(
            ServiceRequest.objects.filter(customer=request.user)
            .select_related("service", "assigned_to")
            .prefetch_related("payments")
        )
        all_user_payments = list(Payment.objects.filter(customer=request.user))
        paid_total = sum((p.amount for p in all_user_payments if p.status == Payment.Status.PAID), Decimal("0.00"))
        pending_total = sum((p.amount for p in all_user_payments if p.status == Payment.Status.PENDING), Decimal("0.00"))
        balance_due = sum(
            (Decimal(r.payment_summary()["balance_due"]) for r in reqs if r.status == ServiceRequest.Status.COMPLETED and r.quote_amount),
            Decimal("0.00"),
        )
        return Response({
            "payment_mode": settings.PAYMENT_MODE,
            "bank_details": DEMO_BANK_DETAILS if is_sandbox() else None,
            "totals": {
                "paid_total": f"{paid_total:.2f}",
                "pending_total": f"{pending_total:.2f}",
                "balance_due": f"{balance_due:.2f}",
                "payment_count": len(all_user_payments),
            },
            "results": PaymentSerializer(payments, many=True, context={"request": request}).data,
        })


class AdminRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminRequestSerializer
    permission_classes = [IsDashboardUser]
    filterset_fields = ["status", "assigned_to", "service"]
    search_fields = ["reference", "title", "customer__email", "customer__first_name", "customer__last_name"]
    http_method_names = ["get", "patch", "post", "delete", "head", "options"]

    def get_queryset(self):
        return ServiceRequest.objects.select_related("customer", "service", "assigned_to").prefetch_related("payments")

    def perform_update(self, serializer):
        old_status = serializer.instance.status
        req = serializer.save()
        if req.status != old_status:
            extra = f"\n\nQuote: NPR {req.quote_amount:,.0f}\n{req.quote_note}" if req.status == "quoted" and req.quote_amount else ""
            if req.status == "completed" and req.quote_amount and req.quote_amount > 0:
                extra += f"\n\nYour service is complete. You can now make a partial or full payment from your portal."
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

    @action(detail=True, methods=["get"])
    def payments(self, request, pk=None):
        req = self.get_object()
        qs = req.payments.select_related("request", "customer", "verified_by")
        return Response(AdminPaymentSerializer(qs, many=True, context={"request": request}).data)


class AdminPaymentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Staff/admin view of all client payments, receipt photos, and verification actions."""

    serializer_class = AdminPaymentSerializer
    permission_classes = [IsDashboardUser]
    filterset_fields = ["status", "method", "kind", "request"]
    search_fields = [
        "reference", "transaction_id", "request__reference", "request__title",
        "customer__email", "customer__first_name", "customer__last_name",
    ]

    def get_queryset(self):
        return Payment.objects.select_related("request", "customer", "verified_by").prefetch_related("request__payments")

    @action(detail=True, methods=["post"])
    def verify(self, request, pk=None):
        s = PaymentVerifySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        decision = s.validated_data["action"]
        admin_note = s.validated_data.get("admin_note", "").strip()

        with transaction.atomic():
            base_payment = self.get_object()
            locked_req = ServiceRequest.objects.select_for_update().get(pk=base_payment.request_id)
            payment = Payment.objects.select_for_update().get(pk=base_payment.pk)
            if payment.status != Payment.Status.PENDING:
                return Response({"detail": "Only pending payments can be verified."}, status=status.HTTP_400_BAD_REQUEST)

            now = timezone.now()
            if decision == "approve":
                paid_so_far = sum(
                    (p.amount for p in locked_req.payments.all() if p.status == Payment.Status.PAID),
                    Decimal("0.00"),
                )
                if locked_req.quote_amount is not None and paid_so_far + payment.amount > locked_req.quote_amount:
                    return Response(
                        {"detail": "Approving this payment would exceed the request quote amount."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                payment.status = Payment.Status.PAID
                payment.paid_at = now
            else:
                payment.status = Payment.Status.REJECTED

            payment.admin_note = admin_note
            payment.verified_by = request.user
            payment.verified_at = now
            payment.save(update_fields=["status", "paid_at", "admin_note", "verified_by", "verified_at", "updated_at"])

        note_line = f"\nNote from our team: {admin_note}" if admin_note else ""
        if decision == "approve":
            notify(
                f"Payment verified: {payment.reference}",
                f"Hi {payment.customer.first_name or 'there'},\n\nYour {payment.get_method_display()} payment of "
                f"NPR {payment.amount:,.2f} for \"{locked_req.title}\" ({locked_req.reference}) has been verified and marked paid.{note_line}\n\n"
                f"Details: {portal_url(locked_req)}\n\n- Digital Solutions",
                payment.customer.email,
            )
        else:
            notify(
                f"Payment update: {payment.reference} rejected",
                f"Hi {payment.customer.first_name or 'there'},\n\nYour {payment.get_method_display()} payment of "
                f"NPR {payment.amount:,.2f} for \"{locked_req.title}\" ({locked_req.reference}) could not be verified.{note_line}\n\n"
                f"Please submit a new payment or message our team: {portal_url(locked_req)}\n\n- Digital Solutions",
                payment.customer.email,
            )

        refreshed = self.get_queryset().get(pk=payment.pk)
        return Response(self.get_serializer(refreshed).data)


class StaffListViewSet(viewsets.ReadOnlyModelViewSet):
    """Staff members a request can be assigned to."""

    permission_classes = [IsDashboardUser]
    pagination_class = None

    def get_queryset(self):
        return User.objects.filter(is_active=True).filter(Q(is_superuser=True) | Q(role__in=["admin", "editor"])).order_by("first_name", "username")

    def list(self, request, *args, **kwargs):
        return Response([{"id": u.id, "name": u.display_name()} for u in self.get_queryset()])
