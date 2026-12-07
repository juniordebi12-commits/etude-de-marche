# ==========================================
# ETAPE 1 : Compilation React
# ==========================================

FROM node:22-bookworm-slim AS frontend

WORKDIR /frontend

COPY sanametrics-vite/package.json ./
COPY sanametrics-vite/package-lock.json ./

RUN npm ci --include=dev

COPY sanametrics-vite/ ./

RUN npm run build


# ==========================================
# ETAPE 2 : Application Django
# ==========================================

FROM python:3.13-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV MPLBACKEND=Agg

WORKDIR /app

COPY requirements.txt ./

RUN pip install --no-cache-dir -r requirements.txt

COPY . .

COPY --from=frontend /frontend/dist /app/sanametrics-vite/dist

EXPOSE 8000

CMD ["sh", "-c", "python manage.py collectstatic --noinput && python manage.py migrate --noinput && exec gunicorn market_survey.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 1 --threads 4 --timeout 120"]