from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.utils import UploadTo, unique_slug, validate_image


class ProjectCategory(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=100, unique=True, blank=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Project categories"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Technology(models.Model):
    name = models.CharField(max_length=60, unique=True)
    icon = models.CharField(max_length=40, blank=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Technologies"

    def __str__(self):
        return self.name


class Project(TimeStampedModel):
    title = models.CharField(max_length=150)
    slug = models.SlugField(max_length=170, unique=True, blank=True)
    summary = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    client = models.CharField(max_length=120, blank=True)
    category = models.ForeignKey(ProjectCategory, null=True, blank=True, on_delete=models.SET_NULL, related_name="projects")
    technologies = models.ManyToManyField(Technology, blank=True, related_name="projects")
    cover_image = models.ImageField(upload_to=UploadTo("projects"), blank=True, validators=[validate_image])
    live_url = models.URLField(blank=True)
    repo_url = models.URLField(blank=True)
    completed_on = models.DateField(null=True, blank=True)
    is_featured = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["-is_featured", "-completed_on", "-id"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.title)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class ProjectImage(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to=UploadTo("projects/gallery"), validators=[validate_image])
    caption = models.CharField(max_length=160, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
