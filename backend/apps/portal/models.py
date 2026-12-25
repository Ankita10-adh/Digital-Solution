from decimal import Decimal

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.utils import UploadTo, validate_image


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

    def payment_summary(self):
        """Aggregate payment totals from prefetched payments (no extra query when prefetched)."""
        payments = list(self.payments.all())
        paid_total = sum((p.amount for p in payments if p.status == Payment.Status.PAID), Decimal("0.00"))
        pending_total = sum((p.amount for p in payments if p.status == Payment.Status.PENDING), Decimal("0.00"))
        quote = self.quote_amount or Decimal("0.00")
        has_quote = self.quote_amount is not None and self.quote_amount > 0
        is_completed = self.status == self.Status.COMPLETED
        balance_due = max(quote - paid_total, Decimal("0.00")) if has_quote else Decimal("0.00")
        available_to_pay = max(quote - paid_total - pending_total, Decimal("0.00")) if has_quote else Decimal("0.00")

        if not has_quote:
            payment_status = "not_quoted"
            payment_status_label = "No quote yet"
        elif paid_total >= quote:
            payment_status = "paid"
            payment_status_label = "Paid"
        elif paid_total > 0:
            payment_status = "partial"
            payment_status_label = "Partially paid"
        elif pending_total > 0:
            payment_status = "pending_verification"
            payment_status_label = "Pending verification"
        else:
            payment_status = "unpaid"
            payment_status_label = "Unpaid"

        can_pay = is_completed and has_quote and available_to_pay > 0
        return {
            "quote_amount": f"{quote:.2f}" if has_quote else None,
            "paid_total": f"{paid_total:.2f}",
            "pending_total": f"{pending_total:.2f}",
            "balance_due": f"{balance_due:.2f}",
            "available_to_pay": f"{available_to_pay:.2f}",
            "payment_status": payment_status,
            "payment_status_label": payment_status_label,
            "payment_count": len(payments),
            "can_pay": can_pay,
            "payment_mode": settings.PAYMENT_MODE,
        }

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


class Payment(TimeStampedModel):
    class Method(models.TextChoices):
        ESEWA = "esewa", "eSewa"
        KHALTI = "khalti", "Khalti"
        CASH = "cash", "Cash"
        BANK_TRANSFER = "bank_transfer", "Bank transfer"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending verification"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        REJECTED = "rejected", "Rejected"

    class Kind(models.TextChoices):
        FULL = "full", "Full payment"
        PARTIAL = "partial", "Partial payment"

    GATEWAY_METHODS = (Method.ESEWA, Method.KHALTI)
    SANDBOX_METHODS = (Method.ESEWA, Method.KHALTI, Method.BANK_TRANSFER)

    reference = models.CharField(max_length=24, unique=True, blank=True, editable=False)
    request = models.ForeignKey(ServiceRequest, on_delete=models.CASCADE, related_name="payments")
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="payments")
    method = models.CharField(max_length=20, choices=Method.choices)
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.FULL)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    transaction_id = models.CharField(max_length=120, blank=True)
    is_sandbox = models.BooleanField(default=False)
    receipt = models.ImageField(upload_to=UploadTo("receipts"), null=True, blank=True, validators=[validate_image])
    customer_note = models.TextField(max_length=500, blank=True)
    admin_note = models.TextField(max_length=500, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="verified_payments"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.reference:
            self.reference = f"PAY-{self.created_at.year}-{self.pk:04d}"
            super().save(update_fields=["reference"])

    def __str__(self):
        return f"{self.reference} ({self.get_method_display()} NPR {self.amount})"
