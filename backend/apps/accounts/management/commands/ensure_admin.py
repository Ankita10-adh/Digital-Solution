import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Creates the first admin from ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD env vars (does nothing if one exists)."

    def handle(self, *args, **opts):
        User = get_user_model()
        username, email, password = (os.environ.get(k) for k in ("ADMIN_USERNAME", "ADMIN_EMAIL", "ADMIN_PASSWORD"))
        if not (username and email and password):
            self.stdout.write("ADMIN_* variables not set, skipping.")
            return
        if User.objects.filter(role="admin").exists() or User.objects.filter(is_superuser=True).exists():
            self.stdout.write("An admin already exists, skipping.")
            return
        User.objects.create_superuser(username=username, email=email, password=password, role="admin")
        self.stdout.write(self.style.SUCCESS(f"Created admin '{username}'."))
