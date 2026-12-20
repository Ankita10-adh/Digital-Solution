from django.contrib import admin

from .models import Service

admin.site.register(Service, list_display=["title", "is_active", "order"])
