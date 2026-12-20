from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class ServiceRequest(TimeStampedModel):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        IN_REVIEW = "in_review", "In review"
        QUOTED = "quoted", "Quote sent"
        IN_PROGRESS = "in_progress", "In progress"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    class Budget(models.TextChoices):
        UNDER_50K = "under_50k", "Under NPR 50,000"
        B50_150 = "50k_150k", "NPR 50,000 to 150,000"
        B150_500 = "150k_500k", "NPR 150,000 to 500,000"
        ABOVE_500K = "500k_plus", "Above NPR 500,000"
        NOT_SURE = "not_sure", "Not sure yet"

    CUSTOMER_CANCELLABLE = ("submitted", "in_review", "quoted")

    reference = models.CharField(max_length=20, unique=True, blank=True, editable=False)
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="requests")
    service = models.ForeignKey("services.Service", null=True, blank=True, on_delete=models.SET_NULL, related_name="requests")
    title = models.CharField(max_length=150)
    description = models.TextField(max_length=5000)
    budget = models.CharField(max_length=12, choices=Budget.choices, default=Budget.NOT_SURE)
    deadline = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.SUBMITTED)
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_requests")
    quote_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    quote_note = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.reference:
            self.reference = f"DS-{self.created_at.year}-{self.pk:04d}"
            super().save(update_fields=["reference"])

    def __str__(self):
        return f"{self.reference} {self.title}"


class RequestMessage(models.Model):
    request = models.ForeignKey(ServiceRequest, on_delete=models.CASCADE, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    body = models.TextField(max_length=3000)
    is_internal = models.BooleanField(default=False, help_text="Staff-only note, never shown to the customer")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
