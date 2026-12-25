from django.contrib import admin

from .models import Payment, RequestMessage, ServiceRequest


class MessageInline(admin.TabularInline):
    model = RequestMessage
    extra = 0


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    readonly_fields = ["reference", "verified_by", "verified_at", "paid_at", "created_at"]


@admin.register(ServiceRequest)
class ServiceRequestAdmin(admin.ModelAdmin):
    list_display = ["reference", "title", "customer", "status", "quote_amount", "created_at"]
    list_filter = ["status"]
    inlines = [PaymentInline, MessageInline]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["reference", "request", "customer", "method", "kind", "amount", "status", "is_sandbox", "created_at"]
    list_filter = ["status", "method", "kind", "is_sandbox"]
    search_fields = ["reference", "transaction_id", "request__reference", "customer__email"]
