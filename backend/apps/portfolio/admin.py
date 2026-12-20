from django.contrib import admin

from .models import Project, ProjectCategory, ProjectImage, Technology


class ImageInline(admin.TabularInline):
    model = ProjectImage
    extra = 0


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "is_featured", "is_published"]
    inlines = [ImageInline]


admin.site.register([ProjectCategory, Technology])
