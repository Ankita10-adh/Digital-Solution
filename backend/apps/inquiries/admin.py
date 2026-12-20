from django.contrib import admin

from .models import Inquiry

admin.site.register(Inquiry, list_display=["name", "subject", "status", "created_at"], list_filter=["status"])
