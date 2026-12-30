# 004 · Plan de la web pública

> **Estado:** aprobado · **Aprobado:** 2026-12-30 · **Especificación:** [spec.md](spec.md) · **Tareas:** [tasks.md](tasks.md)

## Enfoque

Casi todo es frontal: el cuadro, las lecturas y los permisos ya existen desde 003. La API solo gana la lista de clubes de la portada y las fotos pequeñas. No cambia la base de datos ni el `.env`.

**Una dependencia nueva:** `lean-qr`, para dibujar el QR del cartel (MIT, sin dependencias propias, 69 KB sin comprimir). Solo se descarga al abrir el cartel. Para las pruebas se añade `jsqr`, que lo vuelve a leer.

### Qué se ve al publicarlo

El público ya puede seguir los torneos en la web nueva. El QR del pabellón y la web actual no se tocan hasta 005.

## Lo que se ha medido

| Pregunta | Resultado | Decisión |
|---|---|---|
| ¿Aguanta la API a 200 personas preguntando cada 3 s? | Con 64 robots, sí: 66 lecturas por segundo y marcar tarda 47 ms como mucho. Con 600 personas se satura: 3,3 s por lectura y hasta 3,7 s al marcar | El margen es corto, y se midió en un ordenador rápido. nginx guarda la respuesta 1 segundo |
| ¿Cuándo hay datos en pantalla con 4G lento? (1,6 Mb/s, 150 ms, web actual) | A los 1,9 s | Cabe en los 3 s de CE-401 |
| ¿Y las fotos? | 132 KB cada una. Una sola acaba a los 2,8 s | Hace falta una versión pequeña |

## Directo

### Sondeo

`useApi` admite una opción para repetir la lectura (`WEB-5`, `WEB-12`):

- Pregunta 2,5 segundos después de cada respuesta. nginx la guarda 2 como mucho: un cambio se ve en menos de 5 (RF-402). El plan aprobado decía 3; al construir se vio que nginx cuenta segundos enteros, y «1 segundo» puede ser casi 2.
- Una lectura repetida espera 8 segundos como mucho, y no los 15 de las demás.
- Solo con la página visible. Al volver a ella, o al recuperar la conexión, pregunta en el momento.
- Si falla, conserva lo que había y sigue intentándolo.
- Guarda la hora de los últimos datos. Si la lectura falla o pasan 15 segundos sin datos nuevos, aparece «Sin conexión, datos de las 18:42» (RF-407).
- Descarta una respuesta con una versión del cuadro anterior a la que ya se ve.

### Caché en nginx

Solo para `GET …/torneos/en-directo`:

- Guarda 1 segundo las respuestas correctas. De muchas peticiones a la vez, pasa una. La API recibe como mucho una lectura por segundo y club, mire quien mire (CE-402).
- **Quien tiene sesión la salta.** Si no, tras crear un torneo podría leer que no hay ninguno.
- Los errores no se guardan ni se tapan con datos viejos: la pantalla tiene que enterarse.

### Sin saltos (RF-403)

- El recuadro del siguiente combate mide siempre lo mismo, también con el campeón. Sus nombres se cortan a dos líneas; el nombre entero está en el cuadro.
- El aviso de conexión flota y no empuja el contenido.
- Las casillas del cuadro tienen altura fija y nombres de hasta tres líneas en el móvil. En 003 se midió con nombres cortos: con los largos, la casilla crecía al saberse quién pasaba de ronda.

### Si el torneo termina con la página abierta

La API contesta que no hay torneo en directo. La pantalla pide entonces el que estaba viendo y lo enseña como finalizado, con su campeón. Si se ha borrado, lo dice. Si empieza otro, pasa a él.

### En la gestión

El cuadro de quien dirige se actualiza igual, como se anunció en 003: así dos administradores ven lo mismo. Una confirmación abierta conserva el torneo tal como estaba al abrirla y envía esa versión: si otra persona lo ha cambiado, la API lo rechaza. El plan aprobado detenía la actualización; así se consigue lo mismo y el cuadro de detrás sigue al día.

## Fotos pequeñas

- Al subir una foto se guarda también una versión de 384 px, de unos 35 KB. `foto_service` crea y elimina las dos juntas.
- Las que ya existen se completan al arrancar. Vale también para una copia restaurada. Si una está dañada, se anota y se sigue.
- La API añade `foto_mini_url` junto a `foto_url`. El cuadro y las listas usan la pequeña; el campeón, la grande.

## API

| Operación | Acceso | Respuesta |
|---|---|---|
| `GET /api/clubes` | Público | Clubes visibles con algún robot o torneo: `id`, `nombre`, `logo_url` y `en_directo`. Primero los que tienen torneo en directo, y después por nombre. 100 como mucho |

Las demás lecturas son las de 002 y 003.

**PiarApp caído:** hoy, una visita por minuto espera a que PiarApp conteste para renovar la copia de los clubes, y con la caché esperarían varias. La renovación pasa a segundo plano. Solo se espera cuando se pide un club que no está en la copia.

## Frontal

| Ruta | Pantalla |
|---|---|
| `/` | Clubes con actividad. Con uno solo, lleva a su zona. Sin ninguno, lo dice |
| `/clubes/:clubId` | Directo |
| `…/robots` | La de 002, con fotos pequeñas |
| `…/liga` y `…/gestion/liga` | «En desarrollo» |
| `…/historico` | Finalizados, 20 por página, con «Ver más» |
| `…/historico/:torneoId` | Cuadro de un finalizado. Si sigue en directo, lleva al directo |
| `…/gestion/cartel` | Cartel con QR |

**Zona.** Bajo el nombre y el logo del club, un menú: Torneo, Robots, Liga e Histórico. En la gestión se cambia por el suyo, que gana «Liga» y «Cartel con QR» y ocupa dos líneas en el móvil. «Entrar» deja de ser el botón ámbar y pasa a ser discreto (RF-410).

**Directo**, de arriba abajo:
1. Nombre del torneo y «4 de 8 combates disputados».
2. El siguiente combate, con las dos fotos y los nombres. Con campeón, su foto grande y su nombre.
3. El cuadro, sin botones.

Sin torneo en directo ofrece el último finalizado, con su campeón. Sin ninguno: «Este club aún no ha publicado torneos».

**Pantalla grande.** Desde 900 px las rondas van en columnas, de izquierda a derecha, y cada combate queda a la altura de los dos que lo alimentan. Se hace con CSS y vale para el directo, el histórico y la gestión. Los nombres se cortan a dos líneas y el nombre entero sale al pasar el ratón. Con 64 robots el cuadro es más alto que la pantalla y hay que bajar.

**Cartel.** Una hoja A4 con el nombre y el logo del club, el QR de su zona y la dirección escrita. «Imprimir» abre el diálogo del navegador; al imprimir se ocultan los menús.

**Accesibilidad.** Cada pantalla tiene su título en la pestaña: «Nochebuena · Cerdos Voladores». Los cambios del directo se anuncian a los lectores de pantalla sin interrumpir.

La lista de finalizados se comparte entre el histórico y la gestión. Desaparecen la portada y el inicio de club provisionales.

## Despliegue

Cambian las imágenes y la configuración de nginx. No hay migración ni variables nuevas. El primer arranque crea las fotos pequeñas que falten: con las que hay hoy, es inmediato.

## Cobertura de requisitos

| Requisito | Dónde se cumple | Cómo se prueba |
|---|---|---|
| RF-401 | Rutas fuera de `SoloAdmin` | Cada pantalla sin sesión, y con la sesión caducada |
| RF-402 | `useApi` | Vitest con reloj falso: intervalo, página oculta, vuelta y reconexión. En el navegador, medido con dos dispositivos |
| RF-403 | CSS y altura fija | Navegador: posición de un combate antes y después de cada cambio, también al decidirse la final |
| RF-404, RF-406 | CSS | Navegador a 375 × 667, con 3, 9 y 64 robots y nombres de 60 letras |
| RF-405 | `TorneoResponse` de 003 | Vitest, con pases |
| RF-407 | `useApi` y aviso | Vitest: fallo, espera larga y recuperación |
| RF-408 | Esquemas | Pytest: campos exactos de cada respuesta pública |
| RF-409 | 005 | Las direcciones de destino quedan listas; la redirección se hace en la web anterior |
| RF-410 | `Persona` | Navegador |
| RF-411 | `lean-qr` | Vitest: `jsqr` lee la dirección. En producción, un móvil real |
| RF-412 | API de 003 | Un torneo de otro club da «No encontramos este torneo» |
| RF-413 | `club_service` | Pytest: solo robots, solo torneos, nada, club oculto y orden |
| RF-414 | Frontal | Vitest, en las dos zonas |
| CE-401 | Fotos pequeñas | Chrome con 4G lento simulado: 1,6 Mb/s, 150 ms y procesador 4 veces más lento |
| CE-402 | Caché | Ensayo con 200 y 600 espectadores mientras se marca. En CI, con nginx: muchas lecturas a la vez dan pocas a la API, y quien tiene sesión no usa la caché |
| CE-403 | Frontal | `axe` en cada pantalla, teclado y contraste |
| Casos límite | Frontal y API | Finalizar y borrar con la página abierta, empezar otro, PiarApp caído, club y torneo que no existen |

## Comprobación contra la constitución

| Reglas | Cómo se cumplen |
|---|---|
| `ORG-3`, `ORG-4`, `ORG-9`, `ORG-11` | Club en la ruta y en la consulta. `GET /api/clubes` entra en la lista de públicas. Lo público no espera a PiarApp |
| `API-4`, `API-9`, `API-13` | Respuestas con tipo, listas con límite y sin datos de personas |
| `SEG-13`, `SEG-15` | La foto pequeña sale de la ya comprobada. El QR se dibuja aquí, sin CDN |
| `WEB-5`, `WEB-6`, `WEB-10`, `WEB-12` | Un solo *hook*, cuatro estados, gestión aparte y sondeo |
| `WEB-11` | `/clubes/{club}` va en el QR del cartel: no cambiará sin redirección |
| `UX-1`, `UX-3`, `UX-7`, `UX-8` | Móvil primero, gestión aparte, AA y texto además de color |
| `CAL-3`, `CAL-4`, `TRA-6` | Pruebas de arriba; lo provisional se elimina con sus pruebas |

**Excepciones:** ninguna.

## Medido al construir

| Qué | Resultado |
|---|---|
| Un cambio se ve en otro dispositivo, sin contar la caché (RF-402) | 2,3 s como mucho |
| Saltos en 8 combates seguidos, sin red y al finalizar, con nombres de 60 letras (RF-403) | Ninguno |
| Siguiente combate con 4G lento simulado, 9 y 64 robots (CE-401) | 1,6 a 1,9 s; con sus fotos, 2,5 a 2,7 s |
| Marcar con 200 espectadores, sin caché (CE-402) | 62 ms como mucho |
| Marcar con 600 espectadores y una caché que imita la de nginx | 23 ms como mucho |
| `axe` en cada pantalla, en móvil y escritorio (CE-403) | Sin faltas |

Todo en este ordenador, que es rápido. El servidor real no se ha medido.

## Riesgos

- **La caché solo se prueba en CI**, porque en este ordenador Docker está parado. Allí, de 200 lecturas a la vez pasan 20 como mucho a la API, y con sesión pasan todas.
- **Cobertura del pabellón.** Si la red del recinto se satura, ninguna web llega. Lo último visto se conserva con su hora.
- **Enlaces en WhatsApp.** Al compartir un torneo se verá el nombre genérico de la web, no el del torneo. La especificación no pide más.

## Fuera de este plan

- Las redirecciones desde la web anterior y la importación: 005.
- El contenido de la liga.
