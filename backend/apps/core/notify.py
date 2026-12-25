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


def send_password_reset(user, reset_url):
    notify(
        "Reset your Digital Solutions password",
        f"Hi {user.first_name or 'there'},\n\nWe received a request to reset your password. "
        f"Use the link below to choose a new one (it expires in 1 hour):\n{reset_url}\n\n"
        f"If you did not request this, you can safely ignore this email — your password will not change.\n\n"
        f"- Digital Solutions",
        user.email,
    )


def send_password_changed(user):
    notify(
        "Your Digital Solutions password was changed",
        f"Hi {user.first_name or 'there'},\n\nYour password was just reset. You have been signed out of all devices "
        f"and can sign in again at:\n{settings.FRONTEND_URL.rstrip('/')}/login\n\n"
        f"If you did not make this change, please contact us immediately.\n\n- Digital Solutions",
        user.email,
    )
