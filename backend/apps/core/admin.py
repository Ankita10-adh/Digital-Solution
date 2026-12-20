from django.contrib import admin

from .models import FAQ, SiteSettings, Stat, Value

admin.site.register([SiteSettings, Value, Stat, FAQ])
