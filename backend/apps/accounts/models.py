from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        EDITOR = "editor", "Staff"  # manages content and client requests, not users
        CUSTOMER = "customer", "Customer"

    # Safe default: anyone created without an explicit role is a customer, never staff.
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.CUSTOMER)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=30, blank=True)
    company = models.CharField(max_length=120, blank=True)

    @property
    def is_staff_member(self):
        return self.is_superuser or self.role in (self.Role.ADMIN, self.Role.EDITOR)

    def display_name(self):
        return self.get_full_name() or self.username

    def __str__(self):
        return self.display_name()
