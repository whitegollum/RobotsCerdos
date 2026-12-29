# La misma versión que en .python-version
FROM python:3.12.16-slim-trixie AS dependencias
COPY requirements.txt .
# --no-deps y pip check: si falta alguna dependencia en la lista, la imagen no se construye
RUN python -m venv /venv \
    && /venv/bin/pip install --no-cache-dir --no-deps -r requirements.txt \
    && /venv/bin/pip check

FROM python:3.12.16-slim-trixie
ENV PATH=/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
# El volumen de las fotos nace con el dueño de esta carpeta
RUN useradd --system --uid 10001 --no-create-home robots \
    && install -d -o robots /datos/fotos
WORKDIR /servicio
COPY --from=dependencias /venv /venv
COPY . .
USER 10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=6s --start-period=60s --start-interval=2s \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=5)"]
# Si la migración falla, la API no arranca (DAT-3). Un solo proceso: 001 cuenta con ello.
# La API solo es accesible desde nginx, que es quien fija la dirección de quien llama.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"]
