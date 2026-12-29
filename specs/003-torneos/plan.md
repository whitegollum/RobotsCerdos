# 003 · Plan de los torneos

> **Estado:** pendiente de aprobar · **Especificación:** [spec.md](spec.md) · **Tareas:** [tasks.md](tasks.md)

## Enfoque

El sorteo y el avance son funciones puras. El servicio las aplica dentro de una transacción, con el torneo bloqueado. La base de datos impide por su cuenta los cuadros imposibles. No hay dependencias ni variables de entorno nuevas.

### Qué se ve al publicarlo

Los administradores ya podrán sortear y dirigir. El público todavía no verá el cuadro: esa pantalla es de 004. Hasta entonces, el torneo de verdad sigue en la web actual.

## Decisión pendiente: qué se anula al corregir

`RF-311` decía que solo se anulan «los resultados a los que llegó el robot que ya no avanza». Se queda corto:

> En cuartos se marca por error a **A**. En semifinales, **C** gana a A y después gana la final. Al corregir los cuartos a favor de **B**, la semifinal ya no vale, porque C ganó a quien no debía estar. A no llegó a la final, pero C tampoco puede conservarla: aún tiene que ganar a B.

**Propuesta (D-12):** se anulan todos los resultados posteriores del camino que va de ese combate a la final. El resto del cuadro no se toca. La especificación ya recoge este texto, en la misma rama que el plan. Se aprueban juntos.

## Datos

Migración `0004_torneos`:

**`torneos`**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero, clave primaria | |
| `club_id` | entero, obligatorio | Apunta a `clubes` |
| `nombre`, `nombre_clave` | texto, obligatorios | De 1 a 80 caracteres. `UNIQUE (club_id, nombre_clave)`, como en los robots |
| `estado` | texto | `en_directo` o `finalizado` |
| `version` | entero | Empieza en 1 y sube con cada cambio del cuadro o del estado |
| `fecha_creacion`, `fecha_actualizacion` | instante con zona | |
| `fecha_finalizacion` | instante con zona | Obligatoria si está finalizado, vacía si no |

Un índice único parcial sobre `club_id`, solo para los torneos en directo, impide que haya dos (RF-306).

**`participantes`**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero, clave primaria | |
| `torneo_id`, `club_id` | enteros, obligatorios | Juntos apuntan al torneo. Se borran con él |
| `robot_id` | entero, opcional | Con `club_id` apunta al robot: la base impide que sea de otro club (`ORG-4`). Si se borra la ficha, queda vacío |
| `nombre`, `foto` | texto, opcionales | Vacíos en directo. Se rellenan al finalizar |

- **En directo** se leen el nombre y la foto de la ficha, así que un cambio se ve al momento (RF-206).
- **Al finalizar** se copian los dos, y desde entonces manda la copia (RF-207, RF-317). Manda aunque no haya foto: si no, un robot que compitió sin ella estrenaría después una en el histórico.
- Una restricción exige ficha o nombre. Por eso la base también rechaza borrar un robot que compite (RF-208).

**`combates`**

| Columna | Tipo | Notas |
|---|---|---|
| `torneo_id`, `ronda`, `posicion` | enteros, clave primaria | Un solo combate en cada sitio. La ronda empieza en 1 y la posición en 0 |
| `rival_1_id`, `rival_2_id`, `ganador_id` | enteros, opcionales | Participantes **de ese torneo**, también para la base de datos |

La base exige además que los rivales sean distintos, que el ganador sea uno de ellos y que solo se pase sin combatir en la primera ronda.

Comprobado en PostgreSQL 16 con estas tablas en pequeño: rechaza los nueve casos imposibles que probé y admite los válidos.

## El cuadro

`services/cuadro.py`, sin base de datos ni HTTP (`ARQ-5`):

| Función | Qué hace |
|---|---|
| `sortear(participantes, azar)` | El cuadro completo, con los pases ya avanzados |
| `marcar(cuadro, ronda, posicion, ganador)` | Pone el ganador, lo avanza y anula lo que ya no vale |
| `se_perderian(cuadro, ronda, posicion)` | Los combates que anularía una corrección |
| `siguiente(cuadro)`, `campeon(cuadro)` | Según las reglas de la especificación |

**Sorteo:** se barajan los robots, se eligen al azar los combates de la primera ronda que serán pases y se rellenan en orden. El azar es el del sistema operativo (`SystemRandom`); las pruebas usan uno fijo para que siempre den lo mismo.

Comprobado con un ensayo: 50 torneos de cada tamaño, de 3 a 64, acaban con un campeón tras *N − 1* combates. En 10.000 sorteos de 9 robots, cada uno pasa de ronda entre el 77,2 % y el 78,4 % de las veces (se espera el 77,8 %).

## API

Todo cuelga de `/api/clubes/{club_id}/torneos`.

| Operación | Acceso | Respuesta |
|---|---|---|
| `GET /` | Público | Finalizados, del más reciente al más antiguo: nombre, fechas y campeón. 20 por página, 100 como mucho (`limite`, `antes_de`) |
| `GET /en-directo` | Público | `TorneoResponse`, o `null` si no hay |
| `GET /{id}` | Público | `TorneoResponse` |
| `GET /nombre-libre?nombre=` | Administrador | Un nombre que se puede usar: el pedido o «Nombre (2)». Sin nombre, propone «Torneo» y el del club |
| `POST /` | Administrador | 201 `TorneoResponse` |
| `POST /{id}/marcar` | Administrador | `TorneoResponse` |
| `POST /{id}/finalizar` | Administrador | `TorneoResponse` |
| `DELETE /{id}` | Administrador | 204 · 400 si está en directo |

- **`TorneoResponse`** trae el cuadro entero: participantes, combates, siguiente combate, campeón, disputados y total. Cada combate dice qué resultados se perderían al corregirlo. Así la confirmación sale al momento y la calcula el servidor. 004 usará la misma respuesta.
- **Marcar y corregir son la misma operación.** Se envían la ronda, la posición, el ganador, la versión del cuadro y si se ha confirmado.
- Las lecturas son públicas y no dicen quién gestiona (`API-13`). Un torneo de otro club es un 404.

### Cuándo se rechaza

| Situación | Respuesta |
|---|---|
| El combate no está completo, es un pase o el ganador no es uno de sus rivales | 400 |
| Menos de 3 robots distintos o más de 64, o el club pasaría de 500 fichas | 400 |
| Un robot elegido ya no existe o es de otro club | 404 |
| La versión no es la actual: «El cuadro ha cambiado» | 409 |
| Se anularían resultados y no se ha confirmado | 409 |
| El torneo ya ha terminado | 409 |
| Nombre repetido | 409 |
| Hay otro torneo en directo y no se ha confirmado finalizar **ese** | 409 |

Ante cualquier fallo al marcar, también de red, la pantalla vuelve a pedir el cuadro y muestra lo que hay de verdad.

## Diseño

### Crear

Una sola transacción (RF-305):

```
bloquear el club ──► comprobar el torneo en directo ──► crear las fichas nuevas
                                                              │
   guardar torneo y cuadro ◄── sortear ◄── finalizar el anterior, si se confirmó
```

- La confirmación lleva el `id` del torneo que se finaliza. Si dos personas crean a la vez, o se pulsa dos veces, la segunda petición no lo conoce y se rechaza. Se crea uno solo.
- Un robot «nuevo» que ya tiene ficha usa la que hay. Si se repite, cuenta una vez. Se compara igual que en 002.
- Si algo falla no quedan ni fichas sueltas ni el torneo anterior finalizado.

### Marcar

1. Se bloquea la fila del torneo: dos cambios simultáneos van uno detrás de otro (`DAT-15`).
2. Si ese robot ya es el ganador, se devuelve el cuadro sin cambiar nada. Cubre la doble pulsación.
3. Se compara la versión, se comprueba la confirmación, se aplica y se sube la versión.

### Finalizar y borrar

- Al finalizar se bloquean las fichas mientras se copian el nombre y la foto. Repetirlo no cambia nada. Se envía la versión, para que el aviso de combates pendientes sea cierto.
- Borrar pide confirmación enseñando el nombre, como en los robots.
- **Fotos (RF-210):** antes de eliminar un archivo se mira si lo usa alguna ficha o algún torneo. Se hace al cambiar una foto, borrar un robot y borrar un torneo, siempre después de guardar el cambio.

Los bloqueos se toman siempre en el mismo orden (club, torneo, robots) para que dos operaciones no se esperen mutuamente.

### Registro

Crear, marcar, corregir, finalizar y borrar anotan quién, en qué club, qué torneo y qué combate (`CFG-8`).

## Frontal

| Ruta | Pantalla |
|---|---|
| `/clubes/:clubId/gestion` | Lleva al cuadro si hay torneo en directo, y si no, a «Nuevo torneo» (HU-3.5) |
| `…/gestion/torneo` | Cuadro en directo |
| `…/gestion/torneo/nuevo` | Elegir robots y sortear |
| `…/gestion/torneos` | Finalizados, para borrarlos. Ver su cuadro es de 004 |
| `…/gestion/robots` | La de 002 |

Un menú une las cuatro pantallas.

**Cuadro**
- El nombre de cada robot es un botón. Una pulsación marca al ganador, salvo si se perderían resultados: entonces se enumeran y se pide confirmación.
- El siguiente combate lleva la etiqueta «Siguiente combate»; el ganador, un trofeo y «Ganador»; el pase, «Pasa de ronda» (RF-310, RF-314, `UX-8`).
- **La pantalla no se desplaza al marcar.** Si el siguiente combate ocupara el sitio del anterior, una doble pulsación marcaría también ese. Un botón fijo, «Siguiente: A contra B», lleva hasta él.
- Con campeón, «Finalizar» pasa a ser la acción principal.
- En el móvil, las rondas van una debajo de otra. Las columnas para pantalla grande son de 004.

**Nuevo torneo**
- Lista de robots con foto, buscador y casillas. Los nuevos se escriben uno por línea.
- Un contador siempre visible: «9 robots: 7 de la lista y 2 nuevos».
- El nombre llega ya propuesto y se puede cambiar.
- Si algo se rechaza no se pierde lo elegido, y un nombre no válido dice en qué línea está.

`lib/cuadro.ts` reúne los nombres de las rondas y los textos. `pages/robots` y la ficha de 002 solo cambian para mostrar el rechazo de RF-208, que ya saben enseñar.

## Despliegue

Solo hay una migración, que se aplica al arrancar. No cambian nginx, los volúmenes ni el `.env`. `deploy.sh` ya guarda antes una copia de los datos y las fotos.

## Cobertura de requisitos

| Requisito | Dónde se cumple | Cómo se prueba |
|---|---|---|
| RF-301 | Esquema y servicio | 2, 3, 64 y 65 robots; de la lista, nuevos, ambos y repetidos; de otro club |
| RF-302 | `nombres.py`, `UNIQUE` | Vacío, repetido con otras mayúsculas, numerado y de 80 caracteres |
| RF-303, CE-304 | `cuadro.sortear` | 10.000 sorteos: pases y posiciones, con azar fijo |
| RF-304, RF-309, CE-303 | `cuadro.py` | Todos los tamaños de 3 a 64, jugados hasta el final |
| RF-305, CE-305 | Transacción | Fallo provocado en cada paso: no cambia nada |
| RF-306, RF-307 | Bloqueo e índice parcial | Dos altas simultáneas reales; sin confirmar; confirmando otro torneo |
| RF-308, RF-310 | `cuadro.py` | Combate incompleto, pase y robot ajeno; orden del siguiente |
| RF-311, RF-312 | `cuadro.marcar` | Correcciones en cuadros a medias: lo ajeno al camino no cambia y lo enumerado es justo lo anulado |
| RF-313 | Bloqueo y `version` | Dos marcas simultáneas reales; versión antigua; doble pulsación |
| RF-314 | Frontal | Vitest: el pase no lleva trofeo ni botón |
| RF-315, RF-316 | Servicio | Con y sin campeón; repetir; marcar después |
| RF-206, RF-207, RF-317, CE-202 | Copia al finalizar | Renombrar, cambiar foto y borrar el robot, antes y después de finalizar |
| RF-208 | `robot_service` y restricción | Borrar un robot que compite, también mientras se crea el torneo |
| RF-210 | `robot_service.retirar_foto` | Archivos que quedan tras cada operación |
| RF-318 | Servicio y frontal | Borrar en directo (400); sin confirmar no se llama a la API |
| RF-319 | Rutas y claves | Aislamiento en todas las operaciones |
| CE-301, CE-302 | — | Cronómetro, con un móvil real en producción |

## Comprobación contra la constitución

| Reglas | Cómo se cumplen |
|---|---|
| `ORG-2` a `ORG-4`, `ORG-9` | Club en la ruta, en las consultas y en las claves. Las tres lecturas entran en la lista de públicas |
| `ARQ-4`, `ARQ-5`, `ARQ-6` | Una transacción por operación. Cuadro en funciones puras, aparte del servicio |
| `API-6`, `API-9`, `API-10` | Rechazos como texto que se puede enseñar, histórico por páginas y acciones con verbo |
| `DAT-8`, `DAT-14`, `DAT-15` | Restricciones, copia al finalizar, bloqueo y versión |
| `CFG-8`, `CAL-3`, `CAL-6`, `CAL-9` | Registro y pruebas indicadas arriba |
| `WEB-7`, `UX-1`, `UX-7`, `UX-8` | Confirmaciones, uso con el pulgar, teclado y textos además de color |

**Excepciones:** ninguna.

## Riesgos

- **Robot equivocado sin nada que perder.** Con una sola pulsación el error es fácil, pero se corrige igual: pulsando al otro.
- **Dos administradores a la vez.** El segundo no ve lo que marca el primero hasta que toca algo o recarga. No puede estropear el cuadro. La actualización automática llega con 004.
- **Importación (005).** Debe insertar los torneos por orden de fecha, porque el histórico se ordena por `id`, y rellenar el nombre de quien ya no tenga ficha. El cuadro actual usa las mismas reglas.

## Fuera de este plan

- La pantalla pública del torneo, el histórico con sus cuadros y la actualización automática: 004.
- El apartado «Liga» (RF-414): 004.
