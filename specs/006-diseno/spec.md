# 006 · Diseño como PiarApp

> **Estado:** construida · **Fecha:** 2026-12-30 · **Aprobada:** 2026-12-30 · **Depende de:** 004 · [plan](plan.md) · [tareas](tasks.md) · **Mockup:** [mockup.html](mockup.html) (se descarga y se abre en el navegador)

## Por qué

Quien gestiona pasa de PiarApp a esta web con la misma cuenta, y hoy parecen de dos sitios distintos. Se adopta el aspecto de PiarApp v2 y se ordenan las pantallas para que cada una responda a una sola pregunta.

El mockup enseña el aspecto. Si difiere de este documento, manda el documento.

## Qué cambia y qué no

| | Hoy | Con 006 |
|---|---|---|
| Colores | Azul noche y ámbar | Fondo rosa, tarjetas oscuras, menta para lo ganado y oro para lo que toca |
| Navegación | Pestañas arriba, y otro menú en la gestión | Un solo menú: flotante abajo en el móvil, lateral en el monitor |
| Torneo | Siguiente combate y cuadro | Siguiente combate, progreso y resultados. El cuadro completo está en [Liga](../007-liga-arbol/spec.md) |
| Robot sin foto | Un icono | Un robot-cerdo dibujado, siempre el mismo para ese robot |
| Gestión | Seis apartados | «Dirigir», una pantalla para el torneo en curso y otra para preparar |

Hasta que se construya 007, en Liga estará el cuadro de hoy con los colores nuevos.

**No cambian** las direcciones, los permisos, las reglas del torneo, los datos guardados ni el cartel impreso, que sigue en blanco.

## Pantallas

| Dirección | Menú | Contenido |
|---|---|---|
| `/` | — | Los clubes con actividad, como hoy |
| `/clubes/{club}` | Torneo | Siguiente combate con los dos robots en grande, progreso, últimos resultados y paso al árbol. Es la del QR |
| `/clubes/{club}/liga` | Liga | El árbol ([007](../007-liga-arbol/spec.md)) |
| `/clubes/{club}/robots` | Robots | Fotos en cuadrícula, con buscador |
| `/clubes/{club}/historico` | Histórico | Torneos finalizados. Cada uno se abre con su árbol |
| `/clubes/{club}/gestion` | Dirigir, solo administradores | Marcar al ganador del combate que toca, finalizar, y preparar: torneo nuevo, robots, finalizados y cartel |

## Historias

### HU-6.1 · Moverme con el pulgar (P1)

Como espectador, quiero llegar a cualquier parte desde abajo, con una mano.

**Se prueba sola:** recorrer las cuatro pantallas en un móvil sin sesión.

1. **Dado** un móvil, **cuando** abro la zona de un club, **entonces** el menú está abajo, siempre a la vista, y señala dónde estoy.
2. **Dado** un monitor, **cuando** abro la misma dirección, **entonces** el menú está a la izquierda y el contenido aprovecha el ancho.
3. **Dado** que llego al final de una página, **cuando** miro lo último, **entonces** el menú no lo tapa.

### HU-6.2 · Saber quién combate (P1)

1. **Dado** un torneo en directo, **cuando** abro «Torneo», **entonces** veo a los dos rivales en grande, la ronda y cuántos combates van.
2. **Dado** que hay resultados, **cuando** bajo, **entonces** veo quién venció a quién y en qué ronda.
3. **Dado** que hay campeón, **cuando** abro «Torneo», **entonces** ocupa el sitio del siguiente combate.

### HU-6.3 · Dirigir (P1)

Como administrador, quiero marcar al ganador con una pulsación.

1. **Dado** el combate que toca, **cuando** abro «Dirigir», **entonces** veo dos botones grandes, uno por robot, y con una pulsación queda marcado.
2. **Dado** que quiero corregir o adelantar otro combate, **cuando** lo toco en el árbol, **entonces** elijo al ganador, con las confirmaciones de 003.
3. **Dado** que no hay torneo en directo, **cuando** abro «Dirigir», **entonces** la acción principal es crear uno.
4. **Dado** que no soy administrador, **cuando** miro el menú, **entonces** «Dirigir» no está.

### HU-6.4 · Reconocer a mi robot (P2)

1. **Dado** un robot con foto, **cuando** aparece en cualquier pantalla, **entonces** es su foto.
2. **Dado** un robot sin foto, **cuando** aparece, **entonces** es su dibujo, igual en todas las pantallas y torneos.
3. **Dado** que abro la ficha de un robot, **cuando** la miro, **entonces** veo su foto, sus victorias, sus derrotas y sus títulos en el club.

## Casos límite

- El club no tiene logo en PiarApp: se usa el de la web.
- Nombres de 60 letras: se cortan sin mover ni romper nada, y el completo se ve al abrir el robot o el combate.
- Un robot borrado que compitió: conserva en el histórico su nombre y su foto o su dibujo.
- Un robot no ha competido nunca: su ficha lo dice, en lugar de tres ceros.
- Texto ampliado al 200 % o pantalla de 320 px: nada se solapa ni obliga a desplazarse de lado.
- Se pierde la conexión: el aviso con la hora sigue apareciendo, por encima del menú.

## Requisitos

**Aspecto**
- **RF-601.** Los colores, la letra, los radios, las tarjetas y los botones DEBEN ser los de PiarApp v2, copiados aquí: un cambio en PiarApp no altera esta web.
- **RF-602.** Donde un color de PiarApp no llegue al contraste AA, DEBE ajustarse. Medido hoy: el texto blanco sobre el fondo rosa da 4,13 (hace falta 4,5) y el contorno de foco sobre ese fondo, 2,99 (hace falta 3).
- **RF-603.** La letra y los dibujos DEBEN servirse desde la propia web, sin pedir nada a terceros.
- **RF-604.** Ganador, eliminado, siguiente combate y en directo DEBEN distinguirse también por texto o icono.

**Navegación**
- **RF-605.** Cada zona DEBE tener un solo menú, con Torneo, Liga, Robots e Histórico, y «Dirigir» para sus administradores.
- **RF-606.** El menú DEBE estar abajo en el móvil y a la izquierda en el monitor, sin tapar contenido ni avisos.
- **RF-607.** Las direcciones actuales DEBEN seguir funcionando, incluidas las de cada apartado de la gestión.
- **RF-608.** El nombre y el logo del club DEBEN verse en todas las pantallas de su zona.

**Contenido**
- **RF-609.** En un móvil de 375 × 667, el siguiente combate DEBE verse sin desplazarse, con el menú a la vista.
- **RF-610.** Los resultados DEBEN mostrarse por ronda, de la más avanzada a la primera, sin los pases de ronda.
- **RF-611.** Un robot sin foto DEBE tener un dibujo que no cambie entre pantallas, visitas ni torneos.
- **RF-612.** La ficha pública de un robot DEBE mostrar victorias, derrotas y títulos en los torneos de su club. Los pases de ronda no cuentan como victorias.
- **RF-613.** El buscador de robots NO DEBE distinguir mayúsculas ni tildes.

**Dirigir**
- **RF-614.** Marcar al ganador del combate que toca DEBE ser una sola pulsación (`CE-302`).
- **RF-615.** Todo lo que hoy se puede hacer en la gestión DEBE seguir pudiéndose hacer.

## Criterios de éxito

- **CE-601.** Todas las pantallas cumplen WCAG 2.1 AA, comprobado a 375, 1280 y 1920 px.
- **CE-602.** Con 4G lento, el siguiente combate se sigue viendo en menos de 3 segundos (`CE-401`).
- **CE-603.** Ninguna pantalla se desplaza de lado entre 320 y 1920 px.
- **CE-604.** Desde que se abre «Dirigir», marcar un ganador lleva una pulsación.

## Qué cambia de lo ya aprobado

Cambiado el 2026-12-30, al aprobarla:

| Documento | Cambio |
|---|---|
| Constitución, `UX-2` | «Se parte de la imagen actual (fondo azul noche y ámbar)» pasa a «Se parte de la imagen de PiarApp v2». En su propio PR y con versión nueva |
| 004, `HU-4.1` punto 1 | El directo enseña siguiente combate, progreso y resultados; el cuadro pasa a Liga |
| 004, `RF-414` | Se retira el apartado «Liga» de la gestión. El público lo cambia 007 |

## Fuera de alcance

- Colores distintos para cada club y tema claro.
- Cambiar PiarApp.
- Aplicación instalable y avisos al móvil.
- Deshacer el último resultado y dejar el combate pendiente: 003 lo excluye. El botón del mockup no se construye; para corregir se marca al otro robot.
- Elegir de antemano entre 8 y 16 robots, como en el mockup: se siguen admitiendo de 3 a 64.
