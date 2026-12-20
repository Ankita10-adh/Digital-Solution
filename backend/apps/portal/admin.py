from django.contrib import admin

from .models import RequestMessage, ServiceRequest


class MessageInline(admin.TabularInline):
    model = RequestMessage
    extra = 0


@admin.register(ServiceRequest)
class ServiceRequestAdmin(admin.ModelAdmin):
    list_display = ["reference", "title", "customer", "status", "created_at"]
    list_filter = ["status"]
    inlines = [MessageInline]
