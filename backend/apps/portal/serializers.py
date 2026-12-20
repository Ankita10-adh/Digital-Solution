from django.utils import timezone
from rest_framework import serializers

from apps.services.models import Service

from .models import RequestMessage, ServiceRequest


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


class RequestSerializer(serializers.ModelSerializer):
    """What a customer sees. Only title/description/service/budget/deadline can be written, and only on create."""

    service_name = serializers.CharField(source="service.title", read_only=True, default="")
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    budget_label = serializers.CharField(source="get_budget_display", read_only=True)
    assigned_to_name = serializers.SerializerMethodField()
    message_count = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()

    class Meta:
        model = ServiceRequest
        fields = [
            "id", "reference", "title", "description", "service", "service_name", "budget", "budget_label", "deadline",
            "status", "status_label", "quote_amount", "quote_note", "assigned_to_name", "message_count", "can_cancel",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "reference", "status", "quote_amount", "quote_note", "created_at", "updated_at"]

    def get_assigned_to_name(self, obj):
        return obj.assigned_to.display_name() if obj.assigned_to else ""

    def get_message_count(self, obj):
        return obj.messages.filter(is_internal=False).count()

    def get_can_cancel(self, obj):
        return obj.status in ServiceRequest.CUSTOMER_CANCELLABLE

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
