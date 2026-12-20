import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


def verify_turnstile(token, ip=None):
    """Cloudflare Turnstile check. If no secret key is configured, verification is skipped (dev)."""
    secret = settings.TURNSTILE_SECRET_KEY
    if not secret:
        return True
    if not token:
        return False
    try:
        r = requests.post(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            data={"secret": secret, "response": token, "remoteip": ip},
            timeout=5,
        )
        return bool(r.json().get("success"))
    except Exception:  # network problem: fail closed
        logger.exception("Turnstile verification failed")
        return False
