from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from apps.core.utils import validate_image

from .models import Payment, RequestMessage, ServiceRequest


class MessageSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    from_staff = serializers.SerializerMethodField()

    class Meta:
        model = RequestMessage
        fields = ["id", "author_name", "from_staff", "body", "is_internal", "created_at"]
        read_only_fields = ["id", "author_name", "from_staff", "is_internal", "created_at"]

    def get_author_name(self, obj):
        return obj.author.display_name() if obj.author else "Former user"

    def get_from_staff(self, obj):
        return bool(obj.author and obj.author.is_staff_member)

    def validate_body(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Write a message first.")
        return v


class StaffMessageSerializer(MessageSerializer):
    is_internal = serializers.BooleanField(required=False, default=False)

    class Meta(MessageSerializer.Meta):
        read_only_fields = ["id", "author_name", "from_staff", "created_at"]


class PaymentSerializer(serializers.ModelSerializer):
    method_label = serializers.CharField(source="get_method_display", read_only=True)
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    request_reference = serializers.CharField(source="request.reference", read_only=True)
    request_title = serializers.CharField(source="request.title", read_only=True)
    verified_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = [
            "id", "reference", "request", "request_reference", "request_title",
            "method", "method_label", "kind", "kind_label", "amount",
            "status", "status_label", "transaction_id", "is_sandbox",
            "receipt", "customer_note", "admin_note",
            "verified_by_name", "verified_at", "paid_at", "created_at", "updated_at",
        ]
        read_only_fields = fields

    def get_verified_by_name(self, obj):
        return obj.verified_by.display_name() if obj.verified_by else ""


class AdminPaymentSerializer(PaymentSerializer):
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.EmailField(source="customer.email", read_only=True)
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    request_status = serializers.CharField(source="request.status", read_only=True)
    request_status_label = serializers.CharField(source="request.get_status_display", read_only=True)
    request_payment_summary = serializers.SerializerMethodField()

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + [
            "customer_name", "customer_email", "customer_phone",
            "request_status", "request_status_label", "request_payment_summary",
        ]

    def get_customer_name(self, obj):
        return obj.customer.display_name()

    def get_request_payment_summary(self, obj):
        return obj.request.payment_summary()


class PaymentCreateSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=Payment.Method.choices)
    kind = serializers.ChoiceField(choices=Payment.Kind.choices, default=Payment.Kind.FULL)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    transaction_id = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    customer_note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    receipt = serializers.ImageField(required=False, allow_null=True, validators=[validate_image])

    def validate(self, attrs):
        req = self.context["service_request"]
        if req.status != ServiceRequest.Status.COMPLETED:
            raise serializers.ValidationError({"detail": "Payments open once your service request is marked completed."})
        if req.quote_amount is None or req.quote_amount <= 0:
            raise serializers.ValidationError({"detail": "A quote amount must be set before making a payment."})

        summary = req.payment_summary()
        available = Decimal(summary["available_to_pay"])
        if available <= 0:
            if Decimal(summary["pending_total"]) > 0:
                raise serializers.ValidationError(
                    {"detail": "You already have a payment pending verification covering the remaining balance."}
                )
            raise serializers.ValidationError({"detail": "This service request is already fully paid."})

        kind = attrs.get("kind", Payment.Kind.FULL)
        amount = attrs.get("amount")

        if kind == Payment.Kind.FULL:
            attrs["amount"] = available
        else:
            if amount is None:
                raise serializers.ValidationError({"amount": "Enter the partial amount you want to pay."})
            if amount <= 0:
                raise serializers.ValidationError({"amount": "Amount must be greater than zero."})
            if amount > available:
                raise serializers.ValidationError(
                    {"amount": f"Amount cannot exceed the remaining payable balance of NPR {available:,.2f}."}
                )
            if amount == available:
                attrs["kind"] = Payment.Kind.FULL
            attrs["amount"] = amount

        attrs["transaction_id"] = (attrs.get("transaction_id") or "").strip()
        attrs["customer_note"] = (attrs.get("customer_note") or "").strip()
        return attrs


class PaymentVerifySerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=[("approve", "Approve"), ("reject", "Reject")])
    admin_note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class SandboxCompleteSerializer(serializers.Serializer):
    outcome = serializers.ChoiceField(choices=[("success", "Success"), ("failed", "Failed")])


class ReceiptUploadSerializer(serializers.Serializer):
    receipt = serializers.ImageField(required=True, validators=[validate_image])


class RequestSerializer(serializers.ModelSerializer):
    """What a customer sees. Only title/description/service/budget/deadline can be written, and only on create."""

    service_name = serializers.CharField(source="service.title", read_only=True, default="")
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    budget_label = serializers.CharField(source="get_budget_display", read_only=True)
    assigned_to_name = serializers.SerializerMethodField()
    message_count = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()
    payment_summary = serializers.SerializerMethodField()

    class Meta:
        model = ServiceRequest
        fields = [
            "id", "reference", "title", "description", "service", "service_name", "budget", "budget_label", "deadline",
            "status", "status_label", "quote_amount", "quote_note", "assigned_to_name", "message_count", "can_cancel",
            "payment_summary", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "reference", "status", "quote_amount", "quote_note", "created_at", "updated_at"]

    def get_assigned_to_name(self, obj):
        return obj.assigned_to.display_name() if obj.assigned_to else ""

    def get_message_count(self, obj):
        return obj.messages.filter(is_internal=False).count()

    def get_can_cancel(self, obj):
        return obj.status in ServiceRequest.CUSTOMER_CANCELLABLE

    def get_payment_summary(self, obj):
        return obj.payment_summary()

    def validate_title(self, v):
        v = v.strip()
        if len(v) < 5:
            raise serializers.ValidationError("Give your request a short title (at least 5 characters).")
        return v

    def validate_description(self, v):
        v = v.strip()
        if len(v) < 20:
            raise serializers.ValidationError("Tell us a bit more (at least 20 characters) so we can quote accurately.")
        return v

    def validate_service(self, v):
        if v is not None and not v.is_active:
            raise serializers.ValidationError("That service isn't available.")
        return v

    def validate_deadline(self, v):
        if v and v < timezone.localdate():
            raise serializers.ValidationError("The deadline can't be in the past.")
        return v


class AdminRequestSerializer(RequestSerializer):
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.EmailField(source="customer.email", read_only=True)
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    customer_company = serializers.CharField(source="customer.company", read_only=True)

    class Meta(RequestSerializer.Meta):
        fields = RequestSerializer.Meta.fields + ["customer_name", "customer_email", "customer_phone", "customer_company", "assigned_to"]
        read_only_fields = [
            "id", "reference", "title", "description", "service", "budget", "deadline", "created_at", "updated_at",
        ]

    def get_customer_name(self, obj):
        return obj.customer.display_name()

    def get_message_count(self, obj):
        return obj.messages.count()

    def validate_quote_amount(self, v):
        if v is not None and v < 0:
            raise serializers.ValidationError("Quote amount cannot be negative.")
        return v
