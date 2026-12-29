#!/usr/bin/env bash
# Arranca la pila local y la de producción, y comprueba lo que promete la constitución.
# Pensado para CI: crea un .env, y al terminar borra los contenedores y sus datos.
set -euo pipefail

local_=(docker compose -f docker-compose.yml -f docker-compose.local.yml)
produccion=(docker compose)
export RED_PROXY=proxy_prueba

fallo() { echo "::error::$1"; exit 1; }
bien() { echo "bien: $1"; }

# Se guarda antes de buscar: con pipefail, «logs | grep -q» falla justo cuando encuentra algo
registro=$(mktemp)
leer_registro() { sleep 1; "${local_[@]}" logs --no-color "$@" >"$registro"; }

limpiar() {
  local codigo=$?
  if [ "$codigo" -ne 0 ]; then
    "${local_[@]}" logs --no-color --tail 60 || true
    "${produccion[@]}" logs --no-color --tail 60 || true
  fi
  "${local_[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  "${produccion[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  docker network rm "$RED_PROXY" >/dev/null 2>&1 || true
}

[ -e .env ] && fallo "Ya existe un .env: este script es para CI"
cp .env.example .env
trap limpiar EXIT

echo "--- Pila local"
"${local_[@]}" up -d --build --wait --wait-timeout 180 || fallo "La pila local no arranca"
web=http://127.0.0.1:5190

curl -fsS $web/api/health | grep -q '"estado":"bien","base_de_datos":true' || fallo "/api/health no responde bien"
bien "la API y la base de datos responden a través de nginx"

curl -fsS $web/clubes/1 | grep -q 'id="raiz"' || fallo "Una ruta de la aplicación no devuelve la página"
bien "las rutas de la aplicación devuelven la página"

activo=$(curl -fsS $web/ | grep -oE '/assets/[^"]+\.js' | head -1)
for ruta in / "$activo" /api/health /api/no-existe /assets/no-existe.js; do
  cabeceras=$(curl -sS -o /dev/null -D - "$web$ruta" | tr -d '\r')
  for c in content-security-policy x-content-type-options x-frame-options referrer-policy; do
    [ "$(grep -ic "^$c:" <<<"$cabeceras")" = 1 ] || fallo "$ruta: la cabecera $c debe estar una vez"
  done
done
bien "cabeceras de seguridad en páginas, archivos, API y errores"

curl -sSI $web/ | grep -qi '^cache-control: no-cache' || fallo "index.html se guarda en caché"
curl -sSI "$web$activo" | grep -qi 'max-age=31536000' || fallo "Los archivos con hash no se guardan un año"
[ "$(curl -s -o /dev/null -w '%{http_code}' $web/assets/no-existe.js)" = 404 ] || fallo "Un archivo inexistente no da 404"
curl -sSI $web/assets/no-existe.js | grep -qi 'max-age' && fallo "Un 404 se guarda en caché"
bien "caché"

for s in robots-api robots-web; do
  [ "$("${local_[@]}" exec -T $s id -u)" != 0 ] || fallo "$s se ejecuta como root"
done
bien "sin root"

# Fingir una dirección no debe servir: la que llega a la API es la última que no es de confianza
curl -fsS -o /dev/null -H 'X-Forwarded-For: 1.1.1.1, 203.0.113.7' $web/api/health
leer_registro robots-api
grep -q '203\.0\.113\.7' "$registro" || fallo "La API no ve la dirección real"
grep -q '1\.1\.1\.1' "$registro" && fallo "La API se cree una dirección inventada"
bien "dirección de quien llama"

# PiarApp no está: se vuelve a la web con una explicación
donde() { curl -sS -o /dev/null -w '%{redirect_url}' "$@"; }
donde "$web/api/auth/entrar?volver=/clubes/1" | grep -q '/entrar?error=no-disponible&volver=%2Fclubes%2F1$' || fallo "Sin PiarApp no se explica"
curl -sSI $web/ | grep -qi "img-src 'self' data: http://localhost:8100;" || fallo "No se pueden cargar los logos de PiarApp"
bien "sin PiarApp, la web lo explica"

curl -sS -o /dev/null "$web/api/auth/vuelta?code=CODIGO_DE_PRUEBA&state=x"
leer_registro
grep -q 'robots-web.*/api/auth/vuelta' "$registro" || fallo "nginx no anota la vuelta"
grep -q 'robots-api.*/api/auth/vuelta' "$registro" || fallo "La API no anota la vuelta"
grep 'CODIGO_DE_PRUEBA' "$registro" && fallo "El código de PiarApp llega al registro"
bien "el código no llega al registro"

# Cambiar la parte inventada de la dirección no sirve para saltarse el límite
export web
frenadas=$(seq 60 | xargs -P 20 -I{} sh -c 'curl -sS -o /dev/null -w "%{redirect_url}\n" -H "X-Forwarded-For: 1.1.1.{}, 203.0.113.9" "$web/api/auth/entrar"' | grep -c '/entrar?error=demasiados$' || true)
[ "$frenadas" -ge 30 ] || fallo "Solo se han frenado $frenadas de 60 entradas seguidas"
donde -H 'X-Forwarded-For: 203.0.113.10' "$web/api/auth/entrar" | grep -q 'no-disponible' || fallo "El límite afecta a otras direcciones"
bien "límite de intentos por dirección: $frenadas de 60 frenadas"

"${local_[@]}" stop robots-db >/dev/null
[ "$(curl -s -o /dev/null -w '%{http_code}' $web/api/health)" = 503 ] || fallo "Sin base de datos no da 503"
bien "sin base de datos, 503"
"${local_[@]}" down -v

echo "--- Producción"
docker network create "$RED_PROXY" >/dev/null
salida=$("${produccion[@]}" run --rm robots-api 2>&1) && fallo "Producción arranca con la contraseña de ejemplo"
grep -q 'contraseña propia' <<<"$salida" || { echo "$salida"; fallo "Producción falla, pero por otro motivo"; }
"${produccion[@]}" down -v
bien "producción rechaza la contraseña de ejemplo"

sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 32)/; s#^PIARAPP_URL=.*#PIARAPP_URL=https://piarapp.example.org#" .env
salida=$("${produccion[@]}" run --rm robots-api 2>&1) && fallo "Producción arranca con el secreto de ejemplo"
grep -q 'PIARAPP_CLIENT_SECRET' <<<"$salida" || { echo "$salida"; fallo "Producción falla, pero por otro motivo"; }
"${produccion[@]}" down -v
bien "producción rechaza el secreto de ejemplo"

sed -i "s/^PIARAPP_CLIENT_SECRET=.*/PIARAPP_CLIENT_SECRET=$(openssl rand -hex 32)/" .env
# Se despliega como en el servidor: un clon con su .env y el propio deploy.sh
despliegue=$(mktemp -d)
export ROBOTS_COPIAS="$despliegue/copias"
cp -r . "$despliegue/origen"
rm -rf "$despliegue/origen/.git"
git -C "$despliegue/origen" init -q -b main
git -C "$despliegue/origen" add -A
git -C "$despliegue/origen" -c user.name=ci -c user.email=ci@example.org commit -qm prueba
git clone -q "$despliegue/origen" "$despliegue/robots"
bash "$despliegue/robots/deploy.sh" >/dev/null 2>&1 && fallo "deploy.sh sigue sin .env"
cp .env "$despliegue/robots/.env"
bash "$despliegue/robots/deploy.sh" || fallo "El primer despliegue falla"
[ ! -e "$ROBOTS_COPIAS" ] || fallo "Hay una copia de una base que no existía"

en_base() { "${produccion[@]}" exec -T robots-db sh -c 'psql -v ON_ERROR_STOP=1 -qtAU "$POSTGRES_USER" "$POSTGRES_DB"' <<<"$1"; }
en_base "INSERT INTO clubes VALUES (77, 'Copiado', NULL, true, now())"
bash "$despliegue/robots/deploy.sh" || fallo "El segundo despliegue falla"
[ "$(en_base 'SELECT nombre FROM clubes WHERE id = 77')" = Copiado ] || fallo "Desplegar borra datos"
copia=$(find "$ROBOTS_COPIAS" -name 'robots-*.dump')
[ "$(wc -l <<<"$copia")" = 1 ] && [ -s "$copia" ] || fallo "deploy.sh no ha hecho la copia"

# La restauración que explica docs/despliegue.md
en_base "DELETE FROM clubes"
"${produccion[@]}" stop robots-api
"${produccion[@]}" exec -T robots-db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --single-transaction' <"$copia"
"${produccion[@]}" up -d --wait
[ "$(en_base 'SELECT nombre FROM clubes WHERE id = 77')" = Copiado ] || fallo "La copia no se puede recuperar"
bien "deploy.sh despliega, conserva los datos y hace una copia que se recupera"
docker ps --filter label=com.docker.compose.project=robots --format '{{.Names}} {{.Ports}}' | grep -- '->' && fallo "Producción publica puertos"
en_proxy=$(docker network inspect "$RED_PROXY" --format '{{range .Containers}}{{.Name}} {{end}}')
[ "$en_proxy" = "robots-robots-web-1 " ] || fallo "En la red del proxy hay de más: $en_proxy"
docker run --rm --network "$RED_PROXY" --entrypoint wget nginxinc/nginx-unprivileged:1.30.6-alpine \
  -qO- http://robots-web:8080/api/health | grep -q '"estado":"bien"' || fallo "No responde desde la red del proxy"
bien "producción solo expone el frontal, y solo a la red del proxy"
