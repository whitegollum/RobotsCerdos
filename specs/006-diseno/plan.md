# 006 · Plan del diseño como PiarApp

> **Estado:** aprobado · **Aprobado:** 2026-12-30 · **Especificación:** [spec.md](spec.md) · **Tareas:** [tasks.md](tasks.md)

## Enfoque

Es casi todo frontal: estilos, menú y pantallas. Las lecturas, el sondeo, los permisos y las reglas del torneo no se tocan.

La API gana dos cosas: las cifras de un robot, y un dato para que un robot borrado conserve su dibujo. Lo segundo necesita **una migración pequeña**.

**Dependencias:** entra la letra de PiarApp, `@fontsource-variable/host-grotesk` 6.0.1 (licencia OFL), y sale Inter. Nada más.

### Qué se ve al publicarlo

La web entera con el aspecto nuevo. En Liga estará el cuadro de hoy, con los colores nuevos, hasta que llegue el árbol (007).

## Lo que se ha medido

| Pregunta | Resultado | Decisión |
|---|---|---|
| ¿Cuánto hay que cambiar el rosa para que el texto blanco se lea? | `#e83070` da 4,13. `#e51960` da 4,53 | El fondo es `#e51960`: la diferencia apenas se nota |
| ¿Y el contorno de foco, que es menta? | 2,99 sobre el rosa de PiarApp y 3,28 sobre el nuevo | El mismo cambio lo arregla. Sobre menta, oro o blanco, el contorno es oscuro |
| ¿Se distinguen las tarjetas interiores y los campos? | Apenas: 1,28 | Los campos llevan borde claro, 8,98. En las tarjetas basta el texto |
| ¿Pesa más la letra nueva? | Menos: 20 KB, frente a los 49 de Inter | No empeora la primera carga |
| ¿Cuántos dibujos distintos hay? | Con la fórmula del mockup, 120. Eligiendo cada pieza por separado, 18.000 | Cada pieza se elige por separado |

## Base de datos

Migración `0005`: columna `dibujo` en `participantes`, un número que puede quedar vacío.

**Por qué hace falta.** El dibujo sale del número del robot. Al borrar la ficha, el participante pierde ese número, y su dibujo cambiaría en el histórico (`RF-611`). Usar el nombre tampoco vale: al renombrar un robot cambiaría de cara.

- Se rellena al sortear. La migración completa los participantes que ya hay con el número de su robot.
- Un participante cuyo robot ya se había borrado usa su propio número: tendrá un dibujo fijo, aunque no el que habría tenido.
- La importación de 005 la rellenará igual.

## API

| Operación | Acceso | Cambio |
|---|---|---|
| `GET /api/clubes/{club_id}/robots/{robot_id}/marcador` | Público | Nueva: `victorias`, `derrotas` y `titulos` |
| `GET …/torneos/{id}` y `…/en-directo` | Público | Cada participante lleva `dibujo` |

**Cómo se cuenta.** Solo los combates con dos rivales y ganador: un pase de ronda no suma. Un título es ganar la final. El torneo en directo cuenta, y si se corrige un resultado, la cifra cambia con él. Un torneo borrado deja de contar.

Va aparte de la lista de robots para no calcular 500 marcadores cuando se mira uno.

## Aspecto

- **Colores:** los de PiarApp v2 como variables en `:root`, con el fondo ajustado. Los nombres pasan a decir para qué sirven (`--ganador`, `--toca`), no de qué color son. La etiqueta `theme-color` va a juego. El icono de la pestaña sigue siendo el logo.
- **Hoja de estilos:** `styles.css` tiene ya 1.028 líneas. Se parte en base, piezas, menú, cuadro y cartel, y se borra lo que deje de usarse.
- **Robot sin foto:** un componente `DibujoRobot` compone el dibujo con piezas propias. `FotoRobot` lo usa cuando no hay foto o no se puede cargar.
- **Cartel:** sigue en blanco y negro. Se comprueba impreso.

## Menú

Un solo componente, `Menu`, con Torneo, Liga, Robots, Histórico y, para administradores, Dirigir.

- **Móvil:** barra flotante abajo, con icono y texto. Con cinco botones a 320 px, cada uno mide unos 58: el texto baja a 12 px, y se comprueba también con la letra al 200 %.
- **Desde 900 px:** columna a la izquierda.
- La página reserva abajo el alto del menú y el margen de los móviles sin botón. Encima del menú se colocan los avisos, el «Sin conexión» y la barra fija de «Nuevo torneo», que hoy están pegados al borde inferior.
- En la portada, «Entrar» y las páginas de error no hay menú: aún no se ha elegido club.

Desaparecen `Apartados`, `MenuGestion` y el botón «Gestionar».

## Pantallas

| Ruta | Qué cambia |
|---|---|
| `/clubes/:clubId` | Duelo en grande, barra de progreso, resultados y enlace al árbol. Sin cuadro |
| `…/liga` | El cuadro actual del torneo en directo o, si no hay, del último finalizado |
| `…/robots` | Cuadrícula, buscador y ficha con el marcador |
| `…/historico` y `…/historico/:torneoId` | Aspecto nuevo. El cuadro es el mismo hasta 007 |
| `…/gestion` | Lleva a «En curso» o, sin torneo, a «Nuevo torneo», como hoy |
| `…/gestion/torneo` | «En curso»: dos botones grandes y, debajo, el cuadro para corregir o adelantar |
| `…/gestion/preparar` | **Nueva.** Torneo nuevo, robots, finalizados y cartel |
| `…/gestion/torneo/nuevo`, `/torneos`, `/robots`, `/cartel` | Las mismas direcciones, con vuelta a «Preparar» |
| `…/gestion/liga` | Lleva a `…/liga` (`RF-607`) |

### Dirigir: una pulsación, pero no dos

Al marcar, los dos botones pasan al combate siguiente **en el mismo sitio**. Una doble pulsación, o un cambio que llega justo entonces desde otro móvil, marcaría al ganador de un combate que nadie ha mirado.

Por eso, cada vez que cambia el combate los botones muestran el resultado durante 0,8 segundos y no admiten pulsaciones. El resultado se ve en menos de 1 segundo, como pide `CE-302`. Corregir sigue como en 003.

### Resultados que no mueven la lectura

Los resultados van de la ronda más avanzada a la primera: cada uno nuevo entra por arriba y empujaría lo que se está leyendo. La página compensa ese desplazamiento, sin depender de que lo haga el navegador. El recuadro del siguiente combate sigue midiendo siempre lo mismo.

### Buscador

Filtra en el móvil la lista ya cargada, sin tildes ni mayúsculas: «trufon» encuentra «Trufón», y «n» también encuentra «ñ». Si no hay coincidencias, lo dice y ofrece borrar la búsqueda.

## Despliegue

Cambian las dos imágenes, y hay migración. No hay variables nuevas. `deploy.sh` hace la copia, y la API migra al arrancar.

**Para volver atrás** hay que deshacer antes la migración, con la versión nueva todavía instalada. Si no, la API anterior no arranca: Alembic se detiene ante una migración que no conoce. Solo se pierde la columna `dibujo`; robots, torneos y resultados quedan igual. Los pasos se escriben en `docs/despliegue.md` y se ensayan en local.

## Cobertura de requisitos

| Requisito | Dónde se cumple | Cómo se prueba |
|---|---|---|
| RF-601 | `:root` | Vitest: ningún color suelto fuera de las variables. Comparación a la vista con PiarApp |
| RF-602 | `:root` | Vitest calcula el contraste de cada pareja de colores que se usa |
| RF-603 | Letra y dibujos propios | Navegador: ninguna petición a otro dominio, salvo los logos de PiarApp |
| RF-604 | Textos e iconos | Navegador, en escala de grises |
| RF-605, RF-606 | `Menu` | Vitest por perfil. Navegador a 320, 375, 1280 y 1920 px, con cada aviso a la vista |
| RF-607 | `App.tsx` | Vitest: cada dirección de hoy abre su pantalla |
| RF-608 | `ZonaClub` | Vitest, en todas las rutas de la zona |
| RF-609 | CSS | Navegador a 375 × 667, con nombres de 60 letras |
| RF-610 | `lib/cuadro.ts` | Vitest, de 3 a 64 robots, con pases |
| RF-611 | `dibujo` y `DibujoRobot` | Pytest: antes y después de renombrar, finalizar y borrar. Vitest: mismo número, mismo dibujo |
| RF-612 | `robot_service` | Pytest: pases, correcciones, torneo en directo, títulos, robot de otro club |
| RF-613 | `lib/robots.ts` | Vitest |
| RF-614 | «En curso» | Vitest: una pulsación marca, y la segunda no toca el combate siguiente |
| RF-615 | Gestión | Las pruebas de 002 y 003 siguen pasando. Recorrido completo en el navegador |
| CE-601 | Todas | `axe`, teclado, y letra al 200 % |
| CE-602 | Todas | 4G lento simulado, como en 004 |
| CE-603 | CSS | Navegador, cada pantalla de 320 a 1920 px |
| CE-604 | «En curso» | Navegador |
| Casos límite | Varios | Club sin logo, robot borrado, robot que no ha competido, sin conexión |

## Comprobación contra la constitución

| Reglas | Cómo se cumplen |
|---|---|
| `ORG-3`, `ORG-4` | El marcador lleva el club en la ruta y en la consulta |
| `API-13`, `SEG-15` | Sin datos de personas. Sin CDN |
| `WEB-5`, `WEB-6`, `WEB-10`, `WEB-11`, `WEB-15` | Un solo *hook*, cuatro estados, gestión aparte, direcciones intactas y reglas en `lib/` |
| `WEB-17` | El dibujo se compone con piezas de React, no con textos |
| `UX-2` | Se cumple con la versión 2.0.0 de la constitución, que va en su propio PR y **se integra antes** |
| `UX-6` | Los iconos de `lucide-react` siguen siendo los únicos. Los robots son ilustraciones |
| `UX-7`, `UX-8` | AA medido, 44 px y texto además de color |
| `CAL-3`, `TRA-5`, `TRA-6` | Pruebas de arriba. Lo que se sustituye se borra |

**Excepciones:** ninguna.

## Riesgos

- **Es un cambio grande de una vez.** Toca todas las pantallas. Se construye por bloques, pero se publica entero: a medias quedarían dos aspectos mezclados.
- **El público se encuentra el cuadro en otro sitio.** «Torneo» lleva un enlace visible al árbol.
- **Safari y móviles reales.** Aquí solo se prueba con Chrome. Hace falta que mires el menú en un iPhone.

## Fuera de este plan

- El árbol y sus animaciones: 007.
- Cualquier cambio en PiarApp.
