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
| `PIARAPP_API_URL` | Vacía. `http://piar_backend:8000` no sirve: Robots no está en la red interna de PiarApp |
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

## Si algo falla

| Qué se ve | Causa probable |
|---|---|
| La página sale a medias, o una de cada dos peticiones da 404 | Otro contenedor publica el mismo dominio y Traefik reparte las visitas. Para ver cuáles publica: `docker ps --filter label=traefik.enable=true` |
| «PiarApp no está disponible ahora mismo», aunque PiarApp funciona | `PIARAPP_API_URL` no está vacía. Corrígela en `.env` y ejecuta `docker compose up -d --wait` |

`https://robots.cerdosvoladores.org/api/health` dice en `piarapp` si la última llamada a PiarApp salió bien. Es `null` si aún no ha habido ninguna.

## Actualizar

```bash
./deploy.sh
```

Trae `main`, construye las imágenes, guarda en `../robots-copias` una copia de la base de datos y otra de las fotos, y arranca. Conserva las 10 últimas copias de despliegue. Descarta los cambios hechos a mano en los archivos del repositorio, pero no toca `.env`.

Si las imágenes no se construyen o la copia falla, sigue en marcha la versión anterior.

## Volver a la versión anterior

Hazlo solo si la versión nueva falla de verdad: la web deja de responder un par de minutos.

**Si la versión que quitas traía una migración, deshazla antes**, con esa versión todavía instalada. Si no, la anterior no arranca: Alembic se detiene ante una migración que no conoce. Las migraciones están en `backend/alembic/versions`.

Para quitar 006, que trajo la `0005`:

```bash
docker compose stop robots-api
docker compose run --rm --no-deps robots-api alembic downgrade 0004
git log --oneline -5 origin/main
git reset --hard COMMIT_ANTERIOR
docker compose up -d --build --wait
```

Solo se pierde la columna `dibujo`; robots, torneos y resultados quedan igual. `./deploy.sh` volvería a instalar lo que haya en `main`: antes de usarlo, deshaz el cambio en GitHub.

## Copias de seguridad

| Cuándo | Dónde | Cuántas se conservan |
|---|---|---|
| En cada despliegue | `../robots-copias` | 10 |
| Cada noche, a las 4:17 | `../robots-copias/diarias` | 14 |

Cada copia son dos archivos con la misma fecha: la base de datos (`.dump`) y las fotos (`-fotos.tar`). Se comprueba que se pueden leer antes de darlas por buenas, y las antiguas solo se borran después.

### Programar la copia diaria

Una sola vez, en la carpeta del proyecto y con el usuario que despliega. Primero, comprueba que funciona:

```bash
./copiar.sh diaria
```

Después, prográmala. Repetirlo no la duplica:

```bash
echo "17 4 * * * $(id -un) $PWD/copiar.sh diaria >> $(dirname "$PWD")/robots-copias/diarias.log 2>&1" | sudo tee /etc/cron.d/robots-copias
systemctl is-active cron
```

El segundo comando debe responder `active`. Al día siguiente, mira que hay una copia nueva:

```bash
tail ../robots-copias/diarias.log
```

Si las copias dejan de hacerse, `deploy.sh` lo avisa al terminar. Entre despliegues, solo se ve en ese registro. Para dejar de hacerlas: `sudo rm /etc/cron.d/robots-copias`.

### Guardarlas fuera del servidor

Las copias están en el mismo servidor que los datos: si se pierde, se pierden las dos. De vez en cuando, descárgalas a tu equipo, con el mismo usuario que las hace:

```bash
scp -r USUARIO@SERVIDOR:/RUTA/robots-copias/diarias .
```

Contienen nombres de personas y datos de sesión: guárdalas en un sitio privado. El `.env` no va en la copia; guarda sus valores en tu gestor de contraseñas.

### Recuperar una copia

Siempre los dos archivos de la misma fecha. **Sustituye los datos actuales.** Las diarias están en `../robots-copias/diarias`:

```bash
docker compose stop robots-api
docker compose exec -T robots-db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --single-transaction' < ../robots-copias/robots-AAAAMMDD-HHMMSS.dump
docker compose run --rm --no-deps -T robots-api sh -c 'rm -f /datos/fotos/*.webp && tar -C /datos/fotos -xf -' < ../robots-copias/robots-AAAAMMDD-HHMMSS-fotos.tar
docker compose up -d --wait
```

`docker compose down` conserva los datos. `docker compose down -v` **los borra**, también las fotos.
