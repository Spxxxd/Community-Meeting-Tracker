# Multi-stage: build frontend, then run backend that serves the SPA
FROM node:22-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/yarn.lock* frontend/package-lock.json* ./
RUN if [ -f yarn.lock ]; then yarn install --frozen-lockfile; else npm install; fi
COPY frontend/ ./
ENV DISABLE_VISUAL_EDITS=true
ENV DISABLE_EMERGENT_OVERLAY=true
ENV NODE_ENV=production
RUN if [ -f yarn.lock ]; then yarn build; else npm run build; fi

FROM python:3.12-slim
WORKDIR /app
# Backend deps
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
# Backend source
COPY backend/ backend/
# Built frontend
COPY --from=frontend-build /app/frontend/dist frontend/dist

ENV PYTHONUNBUFFERED=1
EXPOSE 10000
# Render sets $PORT
CMD cd backend && uvicorn server:app --host 0.0.0.0 --port ${PORT:-10000}
