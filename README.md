# Robots Cerdos Voladores

Web para sortear, dirigir y ver en directo los torneos de combates de robots de cada club. Se entra con la cuenta de PiarApp.

**Estado:** en construcción. La web en uso sigue siendo la anterior hasta que se complete la [migración](specs/005-migracion/spec.md).

## Documentación

- [Constitución](CONSTITUTION.md): las reglas del proyecto. Se lee antes de tocar nada.
- [Especificaciones](specs/README.md): qué se construye, decisiones tomadas y planes.

## Desarrollo de la API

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

## Desarrollo del frontal

Con Node 26, desde `frontend/`. Se abre en http://localhost:5190 y espera la API en el puerto 8010 (el 8000 es el de PiarApp):

```powershell
npm ci
npm run dev
```

Antes de subir cambios: `npm run lint`, `npm test` y `npm run build`.

Al cambiar la API hay que regenerar los tipos: `.venv\Scripts\python -m scripts.exportar_openapi` en `backend/` y `npm run tipos` en `frontend/`.
