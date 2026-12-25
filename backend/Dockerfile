FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    DJANGO_SETTINGS_MODULE=config.settings.prod
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
RUN SECRET_KEY=build-only-key-0123456789-0123456789 python manage.py collectstatic --noinput

# non-root user
RUN useradd -m app && chown -R app /app
USER app

EXPOSE 10000
# Render sets $PORT. First start: migrate, ensure first admin, optionally load demo content, then serve.
# 2 workers fit comfortably within Render's 512 MB free tier.
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py ensure_admin && if [ \"$SEED_DEMO\" = \"true\" ]; then python manage.py seed_demo --content-only; fi && gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-10000} --workers 2 --timeout 60 --access-logfile -"]
