#!/usr/bin/env bash
# Pone en marcha la última versión de main. Se ejecuta en el servidor:
#   ./deploy.sh
# Descarta los cambios hechos a mano en los archivos del repositorio. No toca .env ni los datos.
set -euo pipefail

# La carpeta del propio script: así nunca despliega otro proyecto
PROYECTO="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
COPIAS="${ROBOTS_COPIAS:-$(dirname "$PROYECTO")/robots-copias}"

error() { echo "ERROR: $1" >&2; exit 1; }

# Todo va en una función para que bash la lea entera antes de que git cambie este archivo
desplegar() {
  cd "$PROYECTO"

  echo ">> [1/6] Comprobaciones"
  [ -d .git ] || error "$PROYECTO no es un clon del repositorio"
  [ -f .env ] || error "falta .env en $PROYECTO. Cópialo de .env.example y rellénalo"
  chmod 600 .env

  echo ">> [2/6] Traer origin/main"
  # Con -c no hace falta cambiar la configuración de git cuando root usa un clon de otro usuario
  git -c safe.directory="$PROYECTO" fetch --prune origin
  git -c safe.directory="$PROYECTO" reset --hard origin/main
  docker compose config --quiet || error "a .env le falta algún valor. Compáralo con .env.example"

  echo ">> [3/6] Construir las imágenes"
  # Si falla, sigue en marcha la versión anterior
  docker compose build --pull

  echo ">> [4/6] Copia de los datos"
  copiar_datos

  echo ">> [5/6] Arrancar"
  # Espera a que los tres servicios estén sanos. Las migraciones se aplican solas
  if ! docker compose up -d --remove-orphans --wait --wait-timeout 180; then
    docker compose ps --all
    docker compose logs --tail 40
    error "la aplicación no ha arrancado. Arriba está el motivo"
  fi

  echo ">> [6/6] Quitar imágenes sin uso"
  docker image prune -f

  echo ">> Estado final"
  docker compose ps
  local direccion
  direccion="$(docker compose exec -T robots-api printenv PUBLIC_URL)"
  if curl -fsS --max-time 15 "$direccion/api/health"; then
    echo
    echo ">> Listo: $direccion"
  else
    echo "AVISO: los contenedores funcionan, pero $direccion no responde." >&2
    echo "La primera vez, el certificado puede tardar un minuto. Si sigue igual, revisa el DNS y Traefik." >&2
  fi
  avisar_si_faltan_copias
}

copiar_datos() {
  if ! docker volume inspect robots_datos >/dev/null 2>&1; then
    echo "Es la primera vez: aún no hay datos"
    return
  fi
  docker compose up -d --wait robots-db
  "$PROYECTO/copiar.sh" despliegue || error "sin copia no se despliega. No se ha cambiado la versión en marcha"
}

# Si cron deja de hacerlas, nadie se entera: se mira en cada despliegue
avisar_si_faltan_copias() {
  if [ -z "$(find "$COPIAS/diarias" -name 'robots-*.dump' -mtime -2 2>/dev/null)" ]; then
    echo "AVISO: no hay ninguna copia diaria de los dos últimos días. Mira «Copias de seguridad» en docs/despliegue.md" >&2
  fi
}

desplegar
exit
