import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def notify(subject, body, to):
    """Fire-and-forget email. A mail problem must never break the request that triggered it."""
    recipients = [t for t in (to if isinstance(to, (list, tuple)) else [to]) if t]
    if not recipients:
        return
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, recipients, fail_silently=False)
    except Exception:
        logger.exception("Could not send email: %s", subject)


def staff_inbox():
    return settings.CONTACT_NOTIFY_EMAIL


def send_welcome(user):
    notify(
        "Welcome to Digital Solutions",
        f"Hi {user.first_name or 'there'},\n\nYour account is ready. You can request a service, follow its progress "
        f"and message our team from your portal:\n{settings.FRONTEND_URL}/portal\n\n- Digital Solutions",
        user.email,
    )
