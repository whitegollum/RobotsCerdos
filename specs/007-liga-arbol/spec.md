# 007 · Liga en árbol

> **Estado:** construida · **Fecha:** 2026-12-30 · **Aprobada:** 2026-12-30 · **Depende de:** 003, 006 · **Mockup:** [mockup.html](../006-diseno/mockup.html), pantalla «Liga»

## Por qué

En el pabellón, el cuadro es el espectáculo. Hoy informa, pero no emociona: un nombre aparece en otra casilla. Con el árbol se ve de un vistazo quién queda, y cada victoria se celebra: el que pierde estalla y el que gana baja volando hasta su siguiente combate.

## Qué es la liga

**Es el torneo del club visto como un árbol** (D-13). No añade datos ni reglas: enseña el torneo en directo o, si no hay, el último finalizado. No hay jornadas, puntos ni clasificación.

## El árbol

1. La primera ronda está arriba y el campeón, abajo. Se avanza siempre hacia abajo.
2. Cada combate se une con el siguiente por una vía. Se ilumina cuando alguien la recorre.
3. Quien pasa de ronda sin combatir aparece arriba solo, con «Pasa de ronda», y su vía ya iluminada. No hay explosión: no ha ganado a nadie.
4. El combate que toca está resaltado, y un sitio sin decidir se ve vacío.

**Cuando no cabe.** Todo a la vez solo es legible hasta cierto tamaño:

| Pantalla | Hasta | Si hay más |
|---|---|---|
| Móvil | 16 sitios en la primera ronda | Se ve por **ramas** de 16, más la **fase final** que las une |
| Monitor | 32 sitios | Dos ramas de 32, más la final |

Se abre en la rama del siguiente combate. Con 9 robots el cuadro tiene 16 sitios, y con 33, 64.

## Las dos animaciones

| | Qué se ve | Dura como mucho |
|---|---|---|
| **Explosión** | Los dos robots se embisten y el que pierde estalla en piezas, chispas y humo. Queda apagado y el ganador, marcado | 1,2 s |
| **Bajada** | Al ganador le salen alas y baja por su vía, que se ilumina a su paso, hasta su sitio en el siguiente combate | 2,2 s |

En la final la explosión es mayor, el ganador baja al puesto de campeón y cae confeti.

## Historias

### HU-7.1 · Ver el árbol (P1)

Como espectador, quiero ver de un vistazo quién sigue y contra quién va.

**Se prueba sola:** abrir la Liga en un móvil con torneos de 3, 9, 16 y 64 robots.

1. **Dado** un torneo en directo, **cuando** abro «Liga», **entonces** veo el árbol tal como está, sin animaciones, con el siguiente combate resaltado.
2. **Dado** un móvil donde no caben los nombres, **cuando** miro el árbol, **entonces** veo a cada robot por su foto, y al tocar un combate, los nombres y el resultado.
3. **Dado** que quiero leer los nombres, **cuando** elijo «De cerca», **entonces** el árbol se amplía y puedo moverme por él.
4. **Dado** que no hay torneo en directo, **cuando** abro «Liga», **entonces** veo el árbol del último finalizado, y se dice que ha terminado.
5. **Dado** un club sin torneos, **cuando** abro «Liga», **entonces** se me dice que aún no hay ninguno.

### HU-7.2 · Vivir cada victoria (P1)

1. **Dado** que tengo el árbol abierto, **cuando** se marca un ganador, **entonces** veo la explosión y después la bajada, sin tocar nada.
2. **Dado** que se decide la final, **cuando** termina la bajada, **entonces** el campeón queda destacado y cae confeti.
3. **Dado** que mi móvil pide menos movimiento, **cuando** se marca un ganador, **entonces** veo el resultado al momento, sin animación.

### HU-7.3 · Proyectarlo en el pabellón (P2)

1. **Dado** un monitor, **cuando** pulso «Pantalla completa», **entonces** solo queda el árbol, con el nombre del torneo y el siguiente combate.
2. **Dado** un torneo que se ve por ramas, **cuando** toca un combate de otra rama, **entonces** en pantalla completa se pasa a ella sola.

### HU-7.4 · Corregir y adelantar desde el árbol (P1)

1. **Dado** que soy administrador, **cuando** toco un combate con sus dos rivales, **entonces** puedo marcar al ganador, con las reglas y confirmaciones de 003.
2. **Dado** que se corrige un resultado, **cuando** se aplica, **entonces** el árbol pasa al estado correcto sin explosión, y se avisa de que se ha corregido.

### HU-7.5 · Revivir un torneo (P2)

1. **Dado** un torneo del histórico, **cuando** lo abro, **entonces** veo su árbol completo.

## Casos límite

- **Llegan dos resultados juntos:** se animan uno detrás de otro, por orden de ronda y posición. Con tres o más, se aplican todos sin animación.
- **Llega un resultado a mitad de una animación:** la que está en marcha termina en el acto y empieza la nueva.
- **La página estaba oculta o sin conexión:** al volver se ve el estado actual, sin repetir lo perdido.
- **El combate está en otra rama:** no se cambia de rama a quien está mirando; se avisa del resultado y se ofrece ir a verlo.
- **Se finaliza o se borra el torneo durante una animación:** se corta y se muestra lo que hay.
- **Se gira el móvil o cambia el tamaño de la ventana:** el árbol se recoloca, sin perder ningún resultado.

## Requisitos

**Árbol**
- **RF-701.** El árbol DEBE mostrar cualquier torneo de 3 a 64 robots según las reglas de 003, con la primera ronda arriba y el campeón abajo.
- **RF-702.** En el móvil, el árbol o la rama visible DEBE caber entero de ancho. Solo «De cerca» se desplaza de lado.
- **RF-703.** Hasta los tamaños de la tabla DEBE verse entero; por encima, por ramas y fase final.
- **RF-704.** Las vías, también las pendientes, DEBEN distinguirse del fondo con un contraste de al menos 3. Las del mockup dan 1,83.
- **RF-705.** Todo combate DEBE poder abrirse con el dedo, el ratón o el teclado, y un lector de pantalla DEBE leer ronda, rivales y ganador.
- **RF-706.** El árbol DEBE sustituir al cuadro actual en el directo, en el histórico y en la gestión. No quedan dos versiones.

**Animaciones**
- **RF-707.** Cada victoria que llega con el árbol visible DEBE mostrar la explosión y después la bajada, salvo en los casos límite descritos.
- **RF-708.** El nombre del ganador DEBE anunciarse en texto al empezar la explosión: nadie espera a la animación para saberlo.
- **RF-709.** Las animaciones NO DEBEN retrasar ni bloquear a quien dirige: puede marcar el siguiente combate mientras se ven.
- **RF-710.** Al terminar o cortarse una animación, lo que se ve DEBE ser siempre el estado real del torneo.
- **RF-711.** Con «menos movimiento» activado en el dispositivo NO DEBE haber animaciones.
- **RF-712.** NO DEBE haber más de tres destellos por segundo.
- **RF-713.** La página NO DEBE desplazarse sola para seguir al ganador, salvo en «De cerca» y en pantalla completa, y nunca mientras la persona la está moviendo.
- **RF-714.** Corregir un resultado NO DEBE mostrar explosión ni bajada.

## Criterios de éxito

- **CE-701.** Desde que se marca un ganador hasta que empieza la explosión en otro dispositivo pasan menos de 5 segundos (`RF-402`).
- **CE-702.** En un móvil de gama media, las animaciones van a 30 imágenes por segundo o más.
- **CE-703.** Para todos los tamaños de 3 a 64, el árbol acaba igual con animaciones que sin ellas.
- **CE-704.** Una persona ajena señala en menos de 5 segundos quién combate ahora y contra quién irá el ganador.

## Qué cambia de lo ya aprobado

Cambiado en 004 el 2026-12-30, al aprobarla:

| Requisito | Cambio |
|---|---|
| `HU-4.4` | Las rondas van de arriba abajo, no en columnas de izquierda a derecha |
| `HU-4.7`, `RF-414` | «Liga» deja de estar en desarrollo |
| `RF-403` | Se mantiene, con las dos salvedades de `RF-713` |
| `RF-406` | Se mantiene salvo en «De cerca», que la persona elige |

## Fuera de alcance

- Jornadas, puntos, clasificación o varios torneos dentro de una misma liga.
- Sonido y vibración.
- Repetir una animación, o reproducir un torneo entero. Los botones «Simular», «Automático» y «Repetir» son solo del mockup.
- Animaciones distintas para cada robot.

## Suposiciones

- El límite de 16 sitios en el móvil sale del mockup, donde cada robot mide 34 px. El de 32 en el monitor no se ha probado: lo comprueba el plan.
