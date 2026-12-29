# Despliegue

Tres contenedores en el servidor de PiarApp: base de datos, API y frontal. Es un proyecto de Compose aparte: arrancarlo o pararlo no afecta a PiarApp.

## Qué hace falta

- Docker con Compose 2.24.4 o posterior.
- Traefik ya en marcha, con la entrada `websecure` y el certificado `letsencrypt`, como lo usa PiarApp.
- El DNS de `robots.cerdosvoladores.org` apuntando al servidor. Sin él, Traefik no puede obtener el certificado.

## Primera vez

```bash
git clone https://github.com/whitegollum/RobotsCerdos.git
cd RobotsCerdos
cp .env.example .env
openssl rand -hex 32
```

Edita `.env`:

| Variable | Valor |
|---|---|
| `POSTGRES_PASSWORD` | Lo que ha escrito `openssl`. Solo letras y números, porque va dentro de una dirección |
| `ROBOTS_HOST` | `robots.cerdosvoladores.org` |
| `PIARAPP_URL` | `https://app2.cerdosvoladores.org` |
| `PIARAPP_API_URL` | Vacía |
| `PIARAPP_CLIENT_SECRET` | Otro valor de `openssl rand -hex 32`, el mismo que `SSO_ROBOTS_CLIENT_SECRET` en PiarApp |
| `RED_PROXY` | La red de Docker que usa Traefik. En PiarApp se llama `proxy` |

`ENTORNO`, `DATABASE_URL` y `PUBLIC_URL` no se usan aquí: Compose los calcula. Después:

```bash
./deploy.sh
```

En el `.env` de PiarApp, y volviendo a arrancarlo después:

| Variable | Valor |
|---|---|
| `SSO_ROBOTS_CLIENT_SECRET` | El mismo secreto |
| `SSO_ROBOTS_REDIRECT_URI` | `https://robots.cerdosvoladores.org/api/auth/vuelta` |
| `SSO_ROBOTS_LOGO_BASE_URL` | `https://app2.cerdosvoladores.org` |

Con la contraseña o el secreto de ejemplo, la API no arranca. Para ver el motivo: `docker compose logs robots-api`.

La contraseña de la base de datos se fija la primera vez. Cambiarla después en `.env` no la cambia dentro de PostgreSQL.

## Actualizar

```bash
./deploy.sh
```

Trae `main`, construye las imágenes, guarda una copia de la base de datos en `../robots-copias` y arranca. Conserva las 10 últimas copias. Descarta los cambios hechos a mano en los archivos del repositorio, pero no toca `.env`.

Si las imágenes no se construyen o la copia falla, sigue en marcha la versión anterior.

## Copias de seguridad

`deploy.sh` hace una en cada despliegue. Para guardar otra, fuera de la carpeta del proyecto:

```bash
docker compose exec -T robots-db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > ../robots-$(date +%F).dump
```

Recuperarla. **Sustituye los datos actuales:**

```bash
docker compose stop robots-api
docker compose exec -T robots-db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --single-transaction' < ../robots-copias/robots-AAAAMMDD-HHMMSS.dump
docker compose up -d --wait
```

Aún no hay copias diarias automáticas.

`docker compose down` conserva los datos. `docker compose down -v` **los borra**.
