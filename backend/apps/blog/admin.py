from django.contrib import admin

from .models import BlogCategory, BlogPost, Tag

admin.site.register(BlogPost, list_display=["title", "status", "published_at"], list_filter=["status"])
admin.site.register([BlogCategory, Tag])
