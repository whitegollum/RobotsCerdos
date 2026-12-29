# Desarrollo

## API

Con Python 3.12, desde `backend/`:

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m pytest
```

Las pruebas arrancan su propio PostgreSQL y lo borran al terminar. Para usar otro, define `DATABASE_URL_PRUEBAS`; el nombre de la base debe acabar en `_pruebas`, porque se borra entera.

Para arrancarla hace falta un PostgreSQL 16 y un `.env` en la raíz, copiado de `.env.example`:

```powershell
.venv\Scripts\python -m alembic upgrade head
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8010
```

Las fotos se guardan en `uploads/`, que no se sube al repositorio. Se cambia con `CARPETA_FOTOS`.

## Frontal

Con Node 26, desde `frontend/`. Se abre en http://localhost:5190 y espera la API en el puerto 8010 (el 8000 es el de PiarApp):

```powershell
npm ci
npm run dev
```

Antes de subir cambios: `npm run lint`, `npm test` y `npm run build`.

Al cambiar la API hay que regenerar los tipos: `.venv\Scripts\python -m scripts.exportar_openapi` en `backend/` y `npm run tipos` en `frontend/`.

## Entrar sin PiarApp

Hay un PiarApp simulado con personas de ejemplo: una administradora, un socio, una superadministradora, alguien sin clubes y la administradora de otro club. Los valores de `.env.example` ya apuntan a él. Desde `backend/`:

```powershell
.venv\Scripts\python -m uvicorn tests.piarapp_simulado:app --port 8100
```

Las personas, los clubes y las respuestas salen de `specs/001-acceso-piarapp/contracts/ejemplos/`. En Safari no se puede entrar en local: exige HTTPS para la cookie de sesión.

## La pila completa con Docker

Copia `.env.example` a `.env` y ejecuta, en la raíz:

```powershell
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

Se abre en http://localhost:5190. Usa el mismo puerto que `npm run dev`: no pueden estar los dos a la vez.

## CI

GitHub comprueba cada subida, en cualquier rama: `backend`, `frontend`, `imagenes` y `secretos`. El trabajo `imagenes` ejecuta `.github/comprobar-pila.sh`, que arranca la pila local y la de producción y borra sus datos al terminar; por eso se niega a ejecutarse si ya hay un `.env`.
