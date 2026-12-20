import uuid
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.deconstruct import deconstructible
from django.utils.text import slugify
from PIL import Image

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}


@deconstructible
class UploadTo:
    """Random file names: no user-controlled paths, no collisions."""

    def __init__(self, folder):
        self.folder = folder

    def __call__(self, instance, filename):
        ext = Path(filename).suffix.lower()
        return f"{self.folder}/{uuid.uuid4().hex}{ext}"


def validate_image(file):
    """Checks size and *actual* image content (not just the extension)."""
    max_mb = getattr(settings, "MAX_IMAGE_SIZE_MB", 5)
    if file.size > max_mb * 1024 * 1024:
        raise ValidationError(f"Image must be smaller than {max_mb} MB.")
    try:
        img = Image.open(file)
        img.verify()
        fmt = img.format
    except Exception:
        raise ValidationError("Upload a valid image file.")
    finally:
        file.seek(0)
    if fmt not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError("Only JPEG, PNG, WEBP or GIF images are allowed.")


def unique_slug(instance, source, field="slug"):
    """Builds a unique slug from `source` for the instance's model."""
    base = slugify(source)[:200] or "item"
    slug, n = base, 2
    Model = instance.__class__
    while Model.objects.filter(**{field: slug}).exclude(pk=instance.pk).exists():
        slug = f"{base}-{n}"
        n += 1
    return slug
