from django.contrib import admin

from .models import Testimonial

admin.site.register(Testimonial, list_display=["client_name", "company", "rating", "is_published"])
