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
curl -sSI $web/ | grep -qi "img-src 'self' data: blob: http://localhost:8100;" || fallo "No se pueden cargar los logos de PiarApp"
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

# Una sesión de administrador puesta a mano: aquí no hay PiarApp con quien entrar
testigo=testigo-de-prueba
"${local_[@]}" exec -T robots-db sh -c 'psql -v ON_ERROR_STOP=1 -qU "$POSTGRES_USER" "$POSTGRES_DB"' <<SQL
INSERT INTO clubes VALUES (1, 'De prueba', NULL, true, now());
INSERT INTO sesiones (id, token_hash, usuario_id, nombre, es_superadmin, fecha_inicio, fecha_caducidad, ultima_comprobacion)
VALUES (1, encode(sha256('$testigo'), 'hex'), 1, 'Prueba', false, now(), now() + interval '1 day', now());
INSERT INTO sesion_clubes VALUES (1, 1, 'administrador');
SQL
robots=$web/api/clubes/1/robots
fotos=$(mktemp -d)
gestionar() { curl -sS -H "Cookie: __Host-sesion=$testigo" -H 'Origin: http://localhost:5190' "$@"; }
"${local_[@]}" exec -T robots-api python -c "
import sys
from PIL import Image
Image.effect_noise((3000, 2000), 80).convert('RGB').save(sys.stdout.buffer, 'JPEG', quality=90)" >"$fotos/buena.jpg"
[ "$(stat -c %s "$fotos/buena.jpg")" -gt 1500000 ] || fallo "La foto de prueba es tan pequeña que no comprueba nada"
id=$(gestionar -H 'Content-Type: application/json' -d '{"nombre":"Babe01"}' "$robots" | grep -oE '"id":[0-9]+' | cut -d: -f2)
[ -n "$id" ] || fallo "No se puede añadir un robot"
foto=$(gestionar -T "$fotos/buena.jpg" "$robots/$id/foto" | grep -oE '/uploads/robots/[0-9a-f]{32}\.webp' | head -1) || fallo "No se puede subir una foto"
curl -fsS -D "$fotos/cabeceras" -o "$fotos/recibida" "$web$foto" || fallo "La foto no se ve"
tr -d '\r' <"$fotos/cabeceras" >"$fotos/limpias"
for c in 'content-type: image/webp' 'content-security-policy: sandbox' 'x-content-type-options: nosniff' \
  'x-frame-options: DENY' 'cache-control: public, max-age=31536000, immutable'; do
  [ "$(grep -ic "^${c%%:*}:" "$fotos/limpias")" = 1 ] && grep -qi "^$c$" "$fotos/limpias" || fallo "La foto no lleva «$c» una vez"
done
curl -fsS -o "$fotos/pequena" "$web${foto%.webp}-mini.webp" || fallo "La foto pequeña no se ve"
[ "$(stat -c %s "$fotos/pequena")" -lt "$(stat -c %s "$fotos/recibida")" ] || fallo "La foto pequeña no es más pequeña"
bien "una foto se sube y se ve en sus dos tamaños, con sus cabeceras"

subir() { gestionar -w ' %{http_code}' -T "$1" "$robots/$id/foto"; }
truncate -s 10600000 "$fotos/algo-grande"
subir "$fotos/algo-grande" | grep -q 'más de 10 MB.* 400$' || fallo "La API no rechaza una foto de más de 10 MB"
truncate -s 12000000 "$fotos/grande"
subir "$fotos/grande" | grep -q '^{"detail":"La foto pesa más de 10 MB.*} 413$' || fallo "nginx no explica que la foto es demasiado grande"
[ "$(gestionar -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' --data-binary "@$fotos/algo-grande" "$robots")" = 413 ] || fallo "Las demás operaciones admiten envíos enormes"
curl -fsS "$robots" | grep -q "$foto" || fallo "Un rechazo cambia la foto anterior"
export robots
seq 60 | xargs -P 20 -I{} sh -c 'curl -sS -X PUT -H "Origin: http://localhost:5190" -H "X-Forwarded-For: 203.0.113.11" "$robots/1/foto"; echo' >"$fotos/muchas"
# Las respuestas llegan mezcladas: se cuentan apariciones y no líneas
frenadas=$(grep -o '{"detail":"Demasiadas fotos seguidas' "$fotos/muchas" | wc -l)
[ "$frenadas" -ge 30 ] || fallo "Solo se han frenado $frenadas de 60 subidas seguidas: $(head -c 300 "$fotos/muchas")"
rm -rf "$fotos"
bien "límites de tamaño y de subidas, con su explicación"

# Un torneo completo de tres robots: uno pasa de ronda y quedan dos combates
torneos=$web/api/clubes/1/torneos
marcar_siguiente='import json, sys
t = json.load(sys.stdin)
s = t["siguiente"]
c = next(c for c in t["combates"] if (c["ronda"], c["posicion"]) == (s["ronda"], s["posicion"]))
print(t["id"], json.dumps({**s, "ganador_id": c["rival_1_id"], "version": t["version"]}))'
gestionar -H 'Content-Type: application/json' -d "{\"nombre\":\"Copa\",\"robot_ids\":[$id],\"nuevos\":[\"Uno\",\"Dos\"]}" "$torneos" >/dev/null
curl -fsS $web/api/clubes | grep -q '"nombre":"De prueba".*"en_directo":true' || fallo "La portada no señala el torneo en directo"

# La API anota cada petición que le llega: así se ve cuántas pasan de nginx
lecturas() { leer_registro robots-api; grep -c 'torneos/en-directo' "$registro" || true; }
export torneos
antes=$(lecturas)
seq 200 | xargs -P 50 -I{} curl -fsS -o /dev/null "$torneos/en-directo?n={}" || fallo "Fallan las lecturas del directo"
publicas=$(($(lecturas) - antes))
[ "$publicas" -ge 1 ] && [ "$publicas" -le 20 ] || fallo "De 200 lecturas a la vez llegan $publicas a la API"
antes=$(lecturas)
for _ in $(seq 10); do gestionar -f -o /dev/null "$torneos/en-directo"; done
propias=$(($(lecturas) - antes))
[ "$propias" = 10 ] || fallo "Con sesión llegan $propias de 10 lecturas a la API"
bien "de 200 lecturas del directo llegan $publicas a la API; con sesión, todas"

# Con sesión, que se salta la caché: siempre el cuadro de después de marcar
for _ in 1 2; do
  read -r torneo marca < <(gestionar -f "$torneos/en-directo" | python3 -c "$marcar_siguiente") || fallo "No se puede crear o seguir un torneo"
  gestionar -f -o /dev/null -H 'Content-Type: application/json' -d "$marca" "$torneos/$torneo/marcar" || fallo "No se puede marcar un ganador"
done
gestionar -f -o /dev/null -H 'Content-Type: application/json' -d '{"version":3}' "$torneos/$torneo/finalizar" || fallo "No se puede finalizar un torneo"
sleep 3
[ "$(curl -fsS "$torneos/en-directo")" = null ] || fallo "El torneo finalizado sigue en directo"
curl -fsS "$torneos" | grep -qE '"nombre":"Copa".*"campeon":"(Babe01|Uno|Dos)"' || fallo "El torneo finalizado no aparece con su campeón"
bien "un torneo se crea, se juega y se finaliza"

"${local_[@]}" stop robots-db >/dev/null
[ "$(curl -s -o /dev/null -w '%{http_code}' $web/api/health)" = 503 ] || fallo "Sin base de datos no da 503"
# Lo guardado hace un momento aún vale: se espera a que caduque
sleep 3
codigo=$(curl -s -o /dev/null -w '%{http_code}' "$torneos/en-directo")
[ "$codigo" -ge 500 ] || fallo "Sin base de datos, el directo responde $codigo"
bien "sin base de datos, 503, también en el directo"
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
en_base "INSERT INTO clubes VALUES (77, 'Copiado', NULL, true, now());
INSERT INTO torneos (id, club_id, nombre, nombre_clave, estado, version, fecha_creacion, fecha_actualizacion)
VALUES (1, 77, 'Copa', 'copa', 'en_directo', 1, now(), now());
INSERT INTO participantes (id, torneo_id, club_id, nombre) VALUES (1, 1, 77, 'Uno'), (2, 1, 77, 'Dos');
INSERT INTO combates VALUES (1, 1, 0, 1, 2, 2)"
hay_torneo() {
  [ "$(en_base 'SELECT nombre FROM combates JOIN participantes ON id = ganador_id')" = Dos ]
}
hay_torneo || fallo "No se ha guardado el torneo de prueba"
en_api() { "${produccion[@]}" exec -T robots-api "$@"; }
en_api sh -c 'echo una-foto >/datos/fotos/prueba.webp'
bash "$despliegue/robots/deploy.sh" 2>"$registro" || { cat "$registro"; fallo "El segundo despliegue falla"; }
grep -q 'no hay ninguna copia diaria' "$registro" || fallo "deploy.sh no avisa de que faltan las copias diarias"
[ "$(en_base 'SELECT nombre FROM clubes WHERE id = 77')" = Copiado ] || fallo "Desplegar borra datos"
hay_torneo || fallo "Desplegar borra los torneos"
[ "$(en_api cat /datos/fotos/prueba.webp)" = una-foto ] || fallo "Desplegar borra las fotos"
copia=$(find "$ROBOTS_COPIAS" -name 'robots-*.dump')
[ "$(wc -l <<<"$copia")" = 1 ] && [ -s "$copia" ] || fallo "deploy.sh no ha hecho la copia"
copia_fotos=${copia%.dump}-fotos.tar
[ -s "$copia_fotos" ] || fallo "deploy.sh no ha copiado las fotos"

# La diaria, como la lanza cron: sin terminal, casi sin entorno y desde otra carpeta
diaria() { (cd / && env -i PATH=/usr/bin:/bin HOME="$HOME" LOGNAME="$USER" ROBOTS_COPIAS="$ROBOTS_COPIAS" "$despliegue/robots/copiar.sh" diaria </dev/null); }
diarias=$ROBOTS_COPIAS/diarias
mkdir -p "$diarias"
for dia in $(seq 10 30); do touch "$diarias/robots-202001$dia-041700.dump" "$diarias/robots-202001$dia-041700-fotos.tar"; done
touch "$diarias/robots-20200131-041700.dump.parcial"
"${produccion[@]}" stop robots-db
diaria && fallo "Sin base de datos, la copia diaria dice que ha ido bien"
[ "$(find "$diarias" -name 'robots-*.dump' | wc -l)" = 21 ] || fallo "Una copia fallida borra las anteriores"
[ -z "$(find "$diarias" -name '*.parcial')" ] || fallo "Una copia fallida deja restos"
"${produccion[@]}" up -d --wait
diaria || fallo "La copia diaria falla"
for tipo in 'robots-*.dump' 'robots-*-fotos.tar'; do
  [ "$(find "$diarias" -name "$tipo" | wc -l)" = 14 ] || fallo "No se conservan 14 copias diarias"
done
[ -s "$copia" ] || fallo "La copia diaria borra las de los despliegues"
[ "$(stat -c %a "$diarias")" = 700 ] || fallo "Cualquiera puede leer las copias"
copia=$(find "$diarias" -name 'robots-*.dump' | sort | tail -1)
copia_fotos=${copia%.dump}-fotos.tar
[ "$(stat -c %a "$copia")" = 600 ] && [ -s "$copia" ] && [ -s "$copia_fotos" ] || fallo "La copia diaria no es válida"
bien "la copia diaria se hace, conserva 14 y no borra nada si falla"

# La restauración que explica docs/despliegue.md, con la copia diaria
en_base "DELETE FROM torneos; DELETE FROM clubes"
hay_torneo && fallo "La prueba de la copia no comprueba nada"
en_api sh -c 'rm /datos/fotos/prueba.webp; echo posterior >/datos/fotos/otra.webp'
"${produccion[@]}" stop robots-api
"${produccion[@]}" exec -T robots-db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --single-transaction' <"$copia"
"${produccion[@]}" run --rm --no-deps -T robots-api sh -c 'rm -f /datos/fotos/*.webp && tar -C /datos/fotos -xf -' <"$copia_fotos"
"${produccion[@]}" up -d --wait
[ "$(en_base 'SELECT nombre FROM clubes WHERE id = 77')" = Copiado ] || fallo "La copia no se puede recuperar"
hay_torneo || fallo "La copia no recupera los torneos"
[ "$(en_api sh -c 'cat /datos/fotos/*.webp')" = una-foto ] || fallo "Las fotos no se pueden recuperar"
bien "deploy.sh despliega, conserva los datos y las fotos, y hace copias que se recuperan"
docker ps --filter label=com.docker.compose.project=robots --format '{{.Names}} {{.Ports}}' | grep -- '->' && fallo "Producción publica puertos"
en_proxy=$(docker network inspect "$RED_PROXY" --format '{{range .Containers}}{{.Name}} {{end}}')
[ "$en_proxy" = "robots-robots-web-1 " ] || fallo "En la red del proxy hay de más: $en_proxy"
docker run --rm --network "$RED_PROXY" --entrypoint wget nginxinc/nginx-unprivileged:1.30.6-alpine \
  -qO- http://robots-web:8080/api/health | grep -q '"estado":"bien"' || fallo "No responde desde la red del proxy"
bien "producción solo expone el frontal, y solo a la red del proxy"
