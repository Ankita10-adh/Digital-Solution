from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.utils import UploadTo, validate_image


class Testimonial(TimeStampedModel):
    client_name = models.CharField(max_length=100)
    company = models.CharField(max_length=120, blank=True)
    position = models.CharField(max_length=100, blank=True)
    message = models.TextField()
    rating = models.PositiveSmallIntegerField(default=5, validators=[MinValueValidator(1), MaxValueValidator(5)])
    photo = models.ImageField(upload_to=UploadTo("testimonials"), blank=True, validators=[validate_image])
    is_published = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "-created_at"]

    def __str__(self):
        return f"{self.client_name} ({self.company})"
