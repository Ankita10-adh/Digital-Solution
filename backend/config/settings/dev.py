from .base import *  # noqa

DEBUG = True
COOKIE_SECURE = False
CORS_ALLOW_ALL_ORIGINS = False
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# Accept both localhost and 127.0.0.1 in development so Vite proxy/CSRF never fails on either hostname
for _origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
    if _origin not in CORS_ALLOWED_ORIGINS:  # noqa: F405
        CORS_ALLOWED_ORIGINS = [*CORS_ALLOWED_ORIGINS, _origin]  # noqa: F405
    if _origin not in CSRF_TRUSTED_ORIGINS:  # noqa: F405
        CSRF_TRUSTED_ORIGINS = [*CSRF_TRUSTED_ORIGINS, _origin]  # noqa: F405
