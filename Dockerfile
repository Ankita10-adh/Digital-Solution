# One image, one URL: React is built first, then Django serves both the API and the built site.
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 DJANGO_SETTINGS_MODULE=config.settings.prod
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
COPY --from=web /web/dist ./frontend_dist
RUN SECRET_KEY=build-only-key-0123456789-0123456789 python manage.py collectstatic --noinput
RUN useradd -m app && chown -R app /app
USER app
EXPOSE 10000
# Render sets $PORT. First start: migrate, optionally create the first admin and demo content, then serve.
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py ensure_admin && if [ \"$SEED_DEMO\" = \"true\" ]; then python manage.py seed_demo --content-only; fi && gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-10000} --workers 2 --timeout 60 --access-logfile -"]
