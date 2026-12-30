#!/usr/bin/env bash
# Guarda una copia de la base de datos y otra de las fotos. Se ejecuta en el servidor:
#   ./copiar.sh diaria       la que lanza cron cada noche
#   ./copiar.sh despliegue   la que hace deploy.sh antes de arrancar
# Cómo programarla y cómo recuperar los datos: docs/despliegue.md
set -euo pipefail

PROYECTO="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
COPIAS="${ROBOTS_COPIAS:-$(dirname "$PROYECTO")/robots-copias}"

error() { echo "$(date '+%F %T') ERROR: $1" >&2; exit 1; }

# En una función, como en deploy.sh: un despliegue puede cambiar este archivo mientras se ejecuta
copiar() {
  local carpeta conservar
  # Cada tipo en su carpeta: desplegar muchas veces en un día no borra las copias diarias
  case "${1:-}" in
    diaria) carpeta="$COPIAS/diarias" conservar=14 ;;
    despliegue) carpeta="$COPIAS" conservar=10 ;;
    *) error "uso: $0 diaria|despliegue" ;;
  esac

  cd "$PROYECTO"
  umask 077
  mkdir -p "$carpeta"
  chmod 700 "$COPIAS" "$carpeta"

  exec 9>"$carpeta/.en-uso"
  flock -w 600 9 || error "hay otra copia en marcha desde hace 10 minutos"
  # Restos de una copia interrumpida
  rm -f "$carpeta"/robots-*.parcial

  local copia
  copia="$carpeta/robots-$(date +%Y%m%d-%H%M%S)"
  # Se escribe con otro nombre para que una copia a medias no parezca buena
  if ! guardar "$copia"; then
    rm -f "$copia".dump.parcial "$copia"-fotos.tar.parcial
    error "no se ha podido hacer la copia. Las anteriores siguen en $carpeta"
  fi
  mv "$copia-fotos.tar.parcial" "$copia-fotos.tar"
  mv "$copia.dump.parcial" "$copia.dump"
  echo "$(date '+%F %T') Guardada en $copia.dump y $copia-fotos.tar"

  # El nombre lleva la fecha: orden alfabético inverso es de más nueva a más antigua
  local tipo
  for tipo in 'robots-*.dump' 'robots-*-fotos.tar'; do
    find "$carpeta" -maxdepth 1 -name "$tipo" | sort -r | tail -n "+$((conservar + 1))" | xargs -r rm --
  done
}

# Encadenado con &&: dentro de un «if», set -e no detiene la función
guardar() {
  docker compose exec -T robots-db \
    sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' >"$1.dump.parcial" \
    && docker compose run --rm --no-deps -T robots-api tar -C /datos/fotos -cf - . >"$1-fotos.tar.parcial" \
    && docker compose exec -T robots-db pg_restore -f /dev/null <"$1.dump.parcial" \
    && tar -tf "$1-fotos.tar.parcial" >/dev/null
}

copiar "$@"
exit
