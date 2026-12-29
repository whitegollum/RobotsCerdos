# 000 · Tareas del esqueleto

> **Plan:** [plan.md](plan.md) · Cada bloque es una rama y un PR. `[P]` se puede hacer a la vez que la anterior. **Tú** marca lo que solo puedes hacer tú.

## Preparación

- [x] **T001** Entorno de Python 3.12 con `pgserver` 0.1.4

## A. Repositorio propio

- [x] **T002** Repositorio local nuevo, con la constitución y las especificaciones
- [x] **T003** `README.md`, `.gitignore` y primer commit
- [ ] **T004** Repositorio en GitHub: `whitegollum/RobotsCerdos`. **Tú:** confirmar si debe ser público y que Actions está activo
- [ ] **T005** Subir `main`. Desde aquí, todo entra por PR

**Control:** los documentos están en GitHub, y el repositorio de la web actual no ha cambiado.

## B. API · `feat/esqueleto-api`

- [x] **T008** `pyproject.toml`, `requirements*.txt`, `.python-version` y configuración de `ruff`, `mypy` y `pytest` (`--strict-markers`)
- [x] **T009** Pruebas de `Settings`: motor que no es PostgreSQL, producción sin HTTPS y contraseña de ejemplo no arrancan
- [x] **T010** `config.py` y `.env.example`
- [x] **T011** `database/`, `models/club.py`, `alembic/` y migración `0001_clubes`
- [x] **T012** `conftest.py` con base propia, migraciones y negativa a usar otra base
- [x] **T013** `test_migraciones.py`: desde cero, y sin diferencias entre migraciones y modelos
- [x] **T014** Pruebas de errores: 404, 400, 409, 422 sin valores recibidos y 500 genérico
- [x] **T015** `errores.py` y `main.py`
- [x] **T016** Pruebas y código de `GET /api/health`, con la base disponible y caída

**Control:** `pytest` en verde en local.

## C. Frontal · `feat/esqueleto-frontal`

- [x] **T017** Proyecto Vite con TypeScript estricto, ESLint, Vitest y `.nvmrc`
- [x] **T018** `npm run tipos`: tipos generados desde OpenAPI
- [x] **T019** Pruebas y código de `lib/api.ts`: errores de texto, 422, tiempo agotado y sin conexión
- [x] **T020** `useApi`, con prueba de que descarta una respuesta antigua
- [x] **T021** [P] `styles.css` con las variables de color y el logo de la web actual, y fuentes servidas desde la propia aplicación
- [x] **T022** `Marco`, componentes de cargando, error y vacío, portada provisional y página no encontrada

**Control:** `npm test` y `npm run build` en verde; revisión en el navegador a 375 px y en escritorio.

## D. Imágenes y CI · `feat/esqueleto-despliegue`

- [ ] **T023** `backend/Dockerfile`: varias etapas, usuario sin privilegios, migraciones antes de arrancar y `healthcheck`
- [ ] **T024** `frontend/Dockerfile` y `nginx.conf.template`, con cabeceras y caché
- [ ] **T025** `docker-compose.yml` y `docker-compose.local.yml`
- [ ] **T026** CI: trabajos `backend`, `frontend`, `imagenes` y `secretos`
- [ ] **T027** Comprobar que CI **falla** cuando debe: una prueba rota, un tipo desfasado y un secreto falso, en una rama que se descarta
- [ ] **T028** `docs/desarrollo.md` y `docs/despliegue.md`
- [ ] **T029** **Tú:** exigir CI en verde para integrar en `main`

**Control final:** CI en verde con la pila completa arrancada. Te enseño el resultado antes de empezar 001.
