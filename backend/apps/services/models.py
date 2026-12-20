from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.utils import UploadTo, unique_slug, validate_image


class Service(TimeStampedModel):
    title = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    short_description = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    features = models.TextField(blank=True, help_text="One feature per line")
    starting_price = models.CharField(max_length=60, blank=True, help_text="e.g. From NPR 60,000")
    icon = models.CharField(max_length=40, blank=True, help_text="Icon name, e.g. a lucide-react icon")
    image = models.ImageField(upload_to=UploadTo("services"), blank=True, validators=[validate_image])
    is_active = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.title)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title
