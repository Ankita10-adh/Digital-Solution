from django.contrib import admin

from .models import TeamMember

admin.site.register(TeamMember, list_display=["name", "role", "is_active", "order"])
