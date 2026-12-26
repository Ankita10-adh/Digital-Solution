from datetime import timedelta
from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent.parent
env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("SECRET_KEY", default="insecure-dev-key-change-me-0123456789-abcdefghij")
DEBUG = env.bool("DEBUG", default=False)
ALLOWED_HOSTS = [h.strip().strip("\"'") for h in env.list("ALLOWED_HOSTS", default=["localhost", "127.0.0.1"]) if h.strip().strip("\"'")]
ADMIN_URL = env("ADMIN_URL", default="manage-ds/")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # third party
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "drf_spectacular",
    "storages",
    # local
    "apps.accounts",
    "apps.core",
    "apps.services",
    "apps.portfolio",
    "apps.blog",
    "apps.team",
    "apps.testimonials",
    "apps.inquiries",
    "apps.portal",
]


MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]


ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

# --- Database: works with Neon PostgreSQL, any DATABASE_URL, or local SQLite ---
_raw_db_url = (env("DATABASE_URL", default="") or "").strip().strip("\"'")
if _raw_db_url.lower().startswith("psql "):
    raise RuntimeError(
        "DATABASE_URL starts with 'psql '. Paste ONLY the connection URI (postgresql://...) with no 'psql ' prefix or quotes."
    )
_db_config = env.db_url_config(_raw_db_url) if _raw_db_url else env.db("DATABASE_URL", default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}")
_db_host = _db_config.get("HOST", "") or ""
_is_neon = _db_host.endswith(".neon.tech")
_is_pooler = "-pooler." in _db_host
if _is_neon:
    _db_config.setdefault("OPTIONS", {}).setdefault("sslmode", "require")
    _db_config["OPTIONS"].setdefault("connect_timeout", 10)
if _is_pooler:
    _db_config["DISABLE_SERVER_SIDE_CURSORS"] = True
_db_config["CONN_MAX_AGE"] = env.int("CONN_MAX_AGE", default=0 if _is_pooler else 60)
_db_config["CONN_HEALTH_CHECKS"] = True
DATABASES = {"default": _db_config}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Kathmandu"
USE_I18N = True
USE_TZ = True

# --- Static & media ---
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

_bucket = env("AWS_STORAGE_BUCKET_NAME", default="")
if _bucket:  # cloud hosts have ephemeral disks, so uploads go to S3-compatible storage
    AWS_STORAGE_BUCKET_NAME = _bucket
    AWS_ACCESS_KEY_ID = env("AWS_ACCESS_KEY_ID", default="")
    AWS_SECRET_ACCESS_KEY = env("AWS_SECRET_ACCESS_KEY", default="")
    AWS_S3_REGION_NAME = env("AWS_S3_REGION_NAME", default=None)
    AWS_S3_ENDPOINT_URL = env("AWS_S3_ENDPOINT_URL", default=None)
    AWS_DEFAULT_ACL = None
    AWS_QUERYSTRING_AUTH = False
    _default_storage = {"BACKEND": "storages.backends.s3.S3Storage"}
else:
    _default_storage = {"BACKEND": "django.core.files.storage.FileSystemStorage"}

STORAGES = {
    "default": _default_storage,
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# React build (copied here by the Dockerfile). Django serves it so one URL hosts the whole site.
FRONTEND_DIST = BASE_DIR / "frontend_dist"
if FRONTEND_DIST.exists():
    WHITENOISE_ROOT = FRONTEND_DIST
    WHITENOISE_INDEX_FILE = True

# Upload limits
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024
MAX_IMAGE_SIZE_MB = 5

# --- CORS / CSRF ---
def _clean_origins(raw_list, fallback):
    cleaned = [o.strip().strip("\"'").rstrip("/") for o in raw_list if o.strip().strip("\"'")]
    return cleaned or [fallback]


FRONTEND_URL = (env("FRONTEND_URL", default="http://localhost:5173") or "http://localhost:5173").strip().strip("\"'").rstrip("/")
CORS_ALLOWED_ORIGINS = _clean_origins(env.list("CORS_ALLOWED_ORIGINS", default=[FRONTEND_URL]), FRONTEND_URL)
if FRONTEND_URL and FRONTEND_URL not in CORS_ALLOWED_ORIGINS:
    CORS_ALLOWED_ORIGINS.append(FRONTEND_URL)
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = _clean_origins(env.list("CSRF_TRUSTED_ORIGINS", default=[FRONTEND_URL]), FRONTEND_URL)
if FRONTEND_URL and FRONTEND_URL not in CSRF_TRUSTED_ORIGINS:
    CSRF_TRUSTED_ORIGINS.append(FRONTEND_URL)

# --- DRF ---
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.accounts.authentication.CookieJWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_PAGINATION_CLASS": "apps.core.pagination.StandardPagination",
    "PAGE_SIZE": 9,
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.AnonRateThrottle", "rest_framework.throttling.UserRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "200/hour",
        "user": "2000/hour",
        "login": "10/min",
        "register": "10/hour",
        "contact": "5/hour",
        "portal_write": "60/hour",
        "password_reset": "5/hour",
        "password_reset_confirm": "15/hour",
    },
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

SPECTACULAR_SETTINGS = {"TITLE": "Digital Solutions API", "VERSION": "1.0.0"}

# --- JWT in HttpOnly cookies ---
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
}
ACCESS_COOKIE = "ds_access"
REFRESH_COOKIE = "ds_refresh"
_samesite = (env("COOKIE_SAMESITE", default="Lax") or "Lax").strip().strip("\"'").lower()
COOKIE_SAMESITE = _samesite.capitalize() if _samesite in ("lax", "strict", "none") else "Lax"
COOKIE_SECURE = not DEBUG
PASSWORD_RESET_TIMEOUT = 3600  # 1 hour

# --- Email / contact form ---
EMAIL_CONFIG = env.email("EMAIL_URL", default="consolemail://")
vars().update(EMAIL_CONFIG)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="Digital Solutions <no-reply@example.com>")
CONTACT_NOTIFY_EMAIL = env("CONTACT_NOTIFY_EMAIL", default="")
TURNSTILE_SECRET_KEY = env("TURNSTILE_SECRET_KEY", default="")

# --- Payments: "sandbox" for demo checkout, switch to "live" when real keys are ready ---
PAYMENT_MODE = env("PAYMENT_MODE", default="sandbox")
ESEWA_PRODUCT_CODE = env("ESEWA_PRODUCT_CODE", default="EPAYTEST")
ESEWA_SECRET_KEY = env("ESEWA_SECRET_KEY", default="")
ESEWA_BASE_URL = env("ESEWA_BASE_URL", default="https://rc-epay.esewa.com.np")
KHALTI_SECRET_KEY = env("KHALTI_SECRET_KEY", default="")
KHALTI_BASE_URL = env("KHALTI_BASE_URL", default="https://a.khalti.com/api/v2")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}

# Swagger-only noise for plain APIViews; real security checks stay on
SILENCED_SYSTEM_CHECKS = ["drf_spectacular.W001", "drf_spectacular.W002"]
