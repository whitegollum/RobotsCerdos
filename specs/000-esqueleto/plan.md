# 000 · Plan del esqueleto

> **Estado:** aprobado · **Aprobado:** 2026-12-29 · **Tareas:** [tasks.md](tasks.md)

## Objetivo

Una aplicación vacía pero completa: API, base de datos, frontal, pruebas, CI e imágenes de Docker funcionando juntas. No tiene ninguna función para el usuario; sirve para que 001 empiece sobre algo probado.

**Terminado** significa: CI en verde, y la pila completa arrancada en CI respondiendo en `/` y en `/api/health` con la base de datos comprobada.

## Condicionantes encontrados

| Hecho comprobado el 2026-12-29                                                                             | Consecuencia                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La web actual se publica desde su propio repositorio | La aplicación nueva vive en otro (D-10). La web actual no se toca hasta 005 |
| En el equipo no hay Docker, WSL ni PostgreSQL | En local se usa `pgserver` 0.1.4, un paquete de Python que trae PostgreSQL 16.2 portátil. Las imágenes y el Compose se prueban en CI |
| `pgserver` no tiene versión para Python 3.13 o posterior, ni se actualiza desde junio de 2024 | Python 3.12 en todas partes. `pgserver` solo se usa en desarrollo, nunca en producción |
| `typescript-eslint` y `openapi-typescript` no admiten TypeScript 7                                         | Se fija TypeScript 5.9.3 y se revisa cuando lo admitan                                                                                                  |

## Versiones

Consultadas el 2026-12-29 en PyPI, npm y Docker Hub.

| Pieza | Versión | Motivo, si no es la última |
|---|---|---|
| Python | 3.12 | Por `pgserver`. Es también la de PiarApp, y recibe correcciones de seguridad hasta octubre de 2028 |
| Node | 26 (LTS) | |
| PostgreSQL | 16 | La misma serie en local, CI y producción, y la de PiarApp. Con soporte hasta noviembre de 2028 |
| FastAPI · Uvicorn | 0.170.3 · 0.58.0 | |
| SQLAlchemy · Alembic · psycopg | 2.1.10 · 1.20.1 · 3.3.11 | |
| Pydantic · pydantic-settings | 2.14.4 · 2.16.4 | |
| httpx | 0.29.0 | Producción (001) y pruebas |
| pytest · ruff · mypy | 9.2.0 · 0.17.8 · 2.5.0 | Solo desarrollo |
| React · React Router | 19.3.1 · 8.5.5 | |
| Vite · Vitest | 8.4.6 · 5.1.2 | |
| TypeScript | 5.9.3 | Ver arriba |
| ESLint · typescript-eslint | 10.17.0 · 8.79.0 | |
| lucide-react | 1.96.0 | |
| nginx-unprivileged | 1.30.6 | Serie estable |
| @fontsource-variable/inter | 6.0.1 | La letra que pide la web actual, servida desde la aplicación |

Las dependencias de Python van en `requirements.txt` (producción) y `requirements-dev.txt`, con versiones exactas también para las indirectas. Pillow y `python-multipart` entran con 002, cuando se usen (`TEC-2`).

## Estructura

La de la sección 3 de la constitución, con estos archivos al terminar:

```
├── .github/workflows/ci.yml
├── .python-version  .nvmrc  .gitignore  .env.example
├── docker-compose.yml  docker-compose.local.yml
├── backend/
│   ├── pyproject.toml  requirements.txt  requirements-dev.txt  Dockerfile  alembic.ini
│   ├── alembic/env.py  alembic/versions/0001_clubes.py
│   ├── app/ main.py  config.py  errores.py
│   │   ├── database/ base.py  sesion.py
│   │   ├── models/ __init__.py  club.py
│   │   ├── schemas/ salud.py
│   │   ├── services/ salud_service.py
│   │   └── routes/ salud.py
│   └── tests/ conftest.py  test_salud.py  test_errores.py  test_migraciones.py  test_config.py
└── frontend/
    ├── package.json  package-lock.json  tsconfig.json  vite.config.ts  eslint.config.js
    ├── Dockerfile  nginx/  index.html
    └── src/ main.tsx  App.tsx  styles.css
        ├── lib/ api.ts  api.test.ts  useApi.ts
        ├── components/ ui.tsx  Marco.tsx
        └── pages/ Portada.tsx  NoEncontrada.tsx
```

## Diseño

**Configuración.** Una clase `Settings`. En esta fase:

| Variable | Uso |
|---|---|
| `ENTORNO` | `local`, `pruebas` o `produccion` |
| `DATABASE_URL` | Conexión a PostgreSQL. Se rechaza cualquier otro motor (`TEC-6`) |
| `PUBLIC_URL` | Dirección pública. En producción, HTTPS obligatorio |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Solo para Compose |
| `ROBOTS_HOST`, `RED_PROXY` | Dominio y red de Traefik, en el Compose |

En producción no arranca con una contraseña vacía o igual a la del ejemplo (`SEG-3`).

**Base de datos.** Motor síncrono con `pool_pre_ping` y `pool_recycle`. La migración `0001` crea `clubes`, la única tabla de la que dependen todas las demás:

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero, clave primaria | El de PiarApp; no se genera aquí |
| `nombre` | texto, obligatorio | |
| `logo_url` | texto, opcional | |
| `visible` | booleano, obligatorio | `false` si deja de aparecer en PiarApp |
| `fecha_actualizacion` | instante con zona | Última copia correcta |

**Arranque.** El contenedor ejecuta `alembic upgrade head` y solo si termina bien lanza Uvicorn (`DAT-3`). Hay **un único proceso** de API: basta para la carga prevista, y 001 se apoya en ello para espaciar las llamadas a PiarApp.

**Errores.** `NoEncontrado` → 404, `ReglaIncumplida` → 400, `Conflicto` → 409, en `errores.py`. Manejadores de 422 y 500 según `API-7` y `API-8`.

**Salud.** `GET /api/health` hace `SELECT 1`. Responde `200 {"estado": "bien", "base_de_datos": true}` o `503` con `false`.

**Frontal.** `api.ts` con tiempo máximo y `ApiError`; `useApi` con descarte de respuestas antiguas; marco con el logo y los colores actuales; portada provisional. Los tipos salen de OpenAPI con `npm run tipos`, y CI falla si están desfasados. En desarrollo, el frontal usa el puerto 5190 y la API el 8010: el 8000 es el de PiarApp, y en 001 hacen falta las dos a la vez.

**nginx.** Imagen `nginx-unprivileged`, puerto 8080. Sirve la aplicación, reenvía `/api/` y `/uploads/`, y añade las cabeceras de `SEG-15`. Las `.html` no se guardan en caché; `/assets/`, un año.

**Compose.** Tres servicios con `healthcheck`. Solo el frontal está en la red del proxy. Los servicios se llaman `robots-db`, `robots-api` y `robots-web`, porque esa red se comparte con PiarApp. `docker-compose.local.yml` se añade al de producción, así que CI prueba los dos; usa otro nombre de proyecto y publica en `127.0.0.1:5190`.

**CI**, en cada subida a cualquier rama:

| Trabajo | Hace |
|---|---|
| `backend` | `ruff` (formato y *lint*), `mypy`, `pytest` contra un PostgreSQL 16 de servicio |
| `frontend` | ESLint, tipos, comprobación de tipos generados, Vitest y compilación |
| `imagenes` | Construye las dos imágenes, arranca la pila local y comprueba `/`, `/api/health`, cabeceras y que no se ejecuta como `root`. Después arranca la de producción: rechaza la contraseña de ejemplo y no publica puertos |
| `secretos` | gitleaks 8.30.1 sobre todo el historial. |

**Pruebas locales.** `conftest.py` usa `DATABASE_URL_PRUEBAS` si existe, como en CI; si no, arranca `pgserver` en una carpeta temporal. Se niega si el nombre de la base no termina en `_pruebas`, aplica las migraciones una vez y deja cada prueba en una transacción que se deshace. Las que comprueban peticiones simultáneas guardan de verdad y limpian después.

## Lo que necesito de ti

| Cuándo | Qué | Por qué |
|---|---|---|
| Bloque A | Confirmar que `whitegollum/RobotsCerdos` debe ser público | Lo es ahora mismo; todo lo que se suba lo podrá leer cualquiera |
| Bloque A | Confirmar que GitHub Actions está activo en él | Todo el proceso se apoya en PR y CI |

## Comprobación contra la constitución

| Reglas | Cómo se cumplen |
|---|---|
| `TEC-1`, `TEC-3`, `TEC-5` | Versiones exactas, grupo `dev` aparte, `.python-version` y `.nvmrc` usados por CI y Docker |
| `TEC-2` | Sin Pillow, `multipart` ni nada de 002 en adelante |
| `ARQ-2`, `ARQ-3`, `ARQ-7` | Se estrenan con `salud`, que sirve de ejemplo |
| `API-4`, `API-6`, `API-7`, `API-8`, `API-12` | Con una prueba cada una |
| `DAT-1` a `DAT-5`, `DAT-7`, `DAT-9`, `DAT-12` | Migración explícita, probada desde cero en CI |
| `SEG-1`, `SEG-2`, `SEG-3`, `SEG-15`, `SEG-16` | Escáner, validación al arrancar, cabeceras y usuario sin privilegios |
| `CAL-1`, `CAL-2`, `CAL-5`, `CAL-7` | Configuración de `pytest` y CI |
| `DES-1` a `DES-7`, `WEB-1`, `WEB-4`, `WEB-5`, `WEB-14` | Según el diseño |

**Excepciones:** ninguna. `ORG-*` y `AUT-*` empiezan en 001.

## Riesgos

- **`pgserver` está abandonado.** Si deja de funcionar, basta con definir `DATABASE_URL_PRUEBAS` hacia cualquier PostgreSQL 16; el código no depende de él.
- **Un fallo de Docker solo se ve en CI.** Es más lento de corregir, pero se detecta antes de integrar.
- **Las versiones son muy recientes.** Se comprueban juntas en la primera tarea de cada parte. Si dos no encajan, se baja la que menos afecte y se anota aquí.
