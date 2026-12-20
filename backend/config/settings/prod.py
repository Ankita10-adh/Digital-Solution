import sentry_sdk

from .base import *  # noqa
from .base import env

DEBUG = False

if SECRET_KEY.startswith("insecure"):  # noqa: F405
    raise RuntimeError("Set a real SECRET_KEY in the environment for production.")
COOKIE_SECURE = True

# Render gives every service a public hostname; trust it automatically.
_render_host = env("RENDER_EXTERNAL_HOSTNAME", default="")
if _render_host:
    ALLOWED_HOSTS = [*ALLOWED_HOSTS, _render_host]  # noqa: F405
    CSRF_TRUSTED_ORIGINS = [*CSRF_TRUSTED_ORIGINS, f"https://{_render_host}"]  # noqa: F405
    if FRONTEND_URL.startswith("http://localhost"):  # noqa: F405
        FRONTEND_URL = f"https://{_render_host}"  # links inside emails

# HTTPS + security headers (hosts like Render/Railway terminate TLS at their proxy)
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=True)
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_SAMESITE = COOKIE_SAMESITE  # noqa: F405
SESSION_COOKIE_SAMESITE = COOKIE_SAMESITE  # noqa: F405
X_FRAME_OPTIONS = "DENY"

# Health check must work over plain HTTP behind the platform's proxy
SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]

if env("SENTRY_DSN", default=""):
    sentry_sdk.init(dsn=env("SENTRY_DSN"), send_default_pii=False, traces_sample_rate=0.1)
