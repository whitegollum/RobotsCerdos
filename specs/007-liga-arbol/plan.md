# 007 · Plan de la liga en árbol

> **Estado:** aprobado · **Aprobado:** 2026-12-30 · **Especificación:** [spec.md](spec.md) · **Tareas:** [tasks.md](tasks.md)

## Enfoque

**Solo cambia el frontal.** La API ya da todo lo que hace falta: los combates, quién ganó, quién es el siguiente y un número de versión. Sin migración, sin dependencias nuevas y sin variables.

El árbol se dibuja siempre a partir del torneo recibido. Las animaciones van **encima** y nunca deciden qué se ve: si se cortan, falla algo o no hay, debajo ya está el resultado correcto (`RF-710`).

**Antes tiene que estar integrado 006**: el árbol usa sus colores, sus dibujos y su menú.

## Lo que se ha medido

| Pregunta | Resultado | Decisión |
|---|---|---|
| ¿Caben 16 sitios en un móvil? | De borde a borde de la tarjeta, cada combate tiene 43 px de ancho a 375, y 36 a 320 | Caben, con los dos robots uno encima de otro, y de 26 a 34 px cada uno. **Necesita una excepción**, más abajo |
| ¿Y 32 en un monitor? | A 1280 px, 58 por combate | Caben con foto, sin nombre |
| ¿Cuándo caben los nombres? | A partir de unos 150 px por combate | Cada ronda decide: las últimas llevan nombre aunque la primera no |
| ¿Qué color hace visibles las vías? | `#96607a`: 3,86 sobre la tarjeta. Se distingue de la vía iluminada, en menta, con 3,58 | Variable nueva, `--via` |
| ¿Cuánto duran las animaciones del mockup? | Explosión, 1,08 s. Bajada, 2,1 s como mucho | Dentro de los límites: se mantienen |

## Las piezas

| Archivo | Qué hace |
|---|---|
| `lib/arbol.ts` | Cálculo puro: sitio de cada combate, forma de cada vía y qué ramas hay, según el torneo y el ancho |
| `lib/novedades.ts` | Compara dos lecturas del torneo y dice qué ha pasado: victorias nuevas, una corrección o nada |
| `components/Arbol.tsx` | El árbol: vías en SVG y un botón por combate |
| `components/ArbolEnVivo.tsx` | Añade las ramas, «De cerca», «Pantalla completa», el anuncio del ganador y las animaciones |
| `components/animaciones/` | Embestida, explosión, bajada y confeti. Se descarga aparte, después del árbol |

`Cuadro.tsx` y sus estilos se borran (`RF-706`).

### Cómo se dibuja

- Los robots son los mismos componentes que en el resto de la web, no una imagen: se leen con un lector de pantalla y siguen nítidos al ampliar.
- Las partículas se pintan en un `canvas` que solo cubre lo que se ve, no el árbol entero: con 64 robots sería enorme en un móvil.
- Los combates van en una lista por ronda, con su título para lectores de pantalla. El tabulador los recorre en ese orden.

### Las ramas

Un cuadro que no cabe se parte en ramas del tamaño que sí cabe, y la **fase final** las une. En el móvil, 32 sitios son dos ramas y la final; 64, cuatro ramas y las semifinales con la final. En el monitor, 64 son dos ramas y la final.

- Se eligen con pestañas: «Rama 1», «Rama 2»… y «Fase final».
- Se abre en la del siguiente combate. Después **no cambia sola**, salvo en pantalla completa.
- Quien gana su rama baja y sale por debajo, y se anuncia que pasa a la fase final.
- Si se gira el móvil y cambia el reparto, se sigue en la rama donde está el combate que se miraba.

## Qué se anima y qué no

Con cada lectura nueva se compara con la anterior:

| Qué ha cambiado | Qué se ve |
|---|---|
| Uno o dos combates tienen ganador nuevo | Se animan, uno detrás de otro |
| Tres o más | Se aplica todo, sin animación |
| Un ganador ha cambiado o ha desaparecido | Estado correcto, sin animación, y «Se ha corregido un resultado» |
| La página estaba oculta, o han pasado más de 10 segundos sin datos | Estado actual, sin animación |
| El combate está en otra rama | Solo el anuncio, con el botón «Ver» |
| El dispositivo pide menos movimiento | El resultado y el anuncio, sin animación |

El anuncio, «Gana Scorpig», sale **al empezar** la explosión (`RF-708`), en un sitio fijo que no mueve nada.

Si llega otra lectura a mitad de una animación, la que está en marcha salta a su final y empieza la nueva.

**Un detalle para que no se adelante el resultado:** el sitio del siguiente combate se ve vacío hasta que el ganador aterriza en él. Solo existe durante la bajada, y se quita también si se corta.

## Pantallas

| Dónde | Qué cambia |
|---|---|
| `…/liga` | El árbol en lugar del cuadro. En el móvil, «Entero» y «De cerca». Encima, con texto, quién combate ahora |
| `…/historico/:torneoId` | El árbol completo, sin animaciones |
| `…/gestion/torneo` | Siguen los dos botones grandes. Debajo, el árbol para corregir y adelantar |

**Al tocar un combate** se abre su ficha: ronda, los dos robots con foto y nombre, y quién ganó. A quien administra le salen dos botones para marcar, con las confirmaciones de 003. Hoy se marca tocando el nombre en el cuadro; en el árbol cuesta una pulsación más, a cambio de no fallar con robots de 34 px.

**Mientras se anima, quien dirige puede seguir:** los botones grandes no esperan a la animación, solo a la pausa de 0,8 segundos que ya tienen (`RF-709`).

**Pantalla completa:** el botón solo aparece si el navegador lo permite. **En un iPhone no saldrá**, porque Safari no deja; en iPad y ordenador, sí. No evita que el monitor se apague: eso se ajusta en el equipo.

## Cobertura de requisitos

| Requisito | Dónde se cumple | Cómo se prueba |
|---|---|---|
| RF-701, RF-703 | `lib/arbol.ts` | Vitest, **todos los tamaños de 3 a 64**: están todos los combates, una sola vez, y cada vía acaba en el suyo |
| RF-702 | `lib/arbol.ts` | Vitest: nada se sale ni se pisa a 320, 375, 768, 1280 y 1920 px. Navegador, lo mismo |
| RF-704 | `--via` | Se añade a la prueba de contraste de 006 |
| RF-705 | `Arbol` | Vitest: el nombre de cada botón. Navegador: teclado y `axe` |
| RF-706 | Tres pantallas | Las pruebas de 003, 004 y 006 pasan sobre el árbol. `Cuadro` ya no existe |
| RF-707, RF-714 | `lib/novedades.ts` | Vitest: cada fila de la tabla de arriba, incluido repetir un combate corregido |
| RF-708 | `ArbolEnVivo` | Vitest: el anuncio está antes de que acabe la explosión |
| RF-709 | «En curso» | Vitest: se marca el siguiente con una animación en marcha |
| RF-710, CE-703 | `ArbolEnVivo` | Vitest, de 3 a 64: se juega entero con animaciones, sin ellas y cortándolas, y acaba igual |
| RF-711 | `ArbolEnVivo` | Vitest y navegador, con «menos movimiento» |
| RF-712 | Animaciones | Navegador: se graban las imágenes de la final y se cuentan los cambios bruscos de luz |
| RF-713 | `ArbolEnVivo` | Navegador: la posición no cambia. En «De cerca», se deja de seguir al ganador al tocar |
| CE-701 | Sondeo de 004 | Navegador: dos ventanas, tiempo de una a otra |
| CE-702 | Animaciones | Navegador con el procesador 4 veces más lento, en la final de 64. **Un móvil de verdad lo compruebas tú** |
| CE-704 | Árbol | **Tú**, con alguien que no lo haya visto |
| Casos límite | Varios | Uno por uno: borrar a mitad, girar, cambiar de rama, volver de la página oculta |

## Comprobación contra la constitución

| Reglas | Cómo se cumplen |
|---|---|
| `WEB-5`, `WEB-12` | El mismo *hook* y el mismo sondeo. No se pide nada más a la API, así que `CE-402` no cambia |
| `WEB-15` | Posiciones, ramas y novedades son funciones puras en `lib/` |
| `WEB-17` | Las animaciones mueven elementos que ya existen. El mockup construía HTML con textos: eso no se copia |
| `WEB-11` | Ninguna dirección cambia |
| `UX-7` | «Menos movimiento», AA medido y teclado. **Con la excepción de abajo** |
| `UX-8` | El ganador lleva copa y el eliminado, aspa, como en 006 |
| `TRA-6` | El cuadro se borra con sus estilos y sus pruebas |

### Excepción aprobada el 2026-12-30

`UX-7` pide zonas táctiles de 44 px. Con 16 sitios en un móvil, los combates de la **primera ronda** miden 43 px de ancho a 375 y 36 a 320, aunque 82 de alto. Se acepta porque «De cerca» los da mucho más grandes, y porque para marcar el combate que toca están los dos botones grandes.

La alternativa es bajar el límite del móvil a 8 sitios. Los robots se verían al doble, pero un torneo de 9 robots ya iría por ramas y se perdería verlo entero de un vistazo. Se aprobó la excepción.

## Lo que ha salido al construirlo

| Qué | Resultado |
|---|---|
| Imágenes por segundo, final de 64 en un móvil simulado, procesador 4 veces más lento | 60 |
| De marcar a ver la embestida en otra ventana, sin la caché de nginx (2 s como mucho) | 2,3 s la peor de 6 |
| Destellos en la final | Más de tres por segundo solo en puntos sueltos, el 0,1 % de la imagen, por el paso de las chispas. El límite de WCAG empieza en el 25 % de la zona que se mira |
| 4G lento simulado | LCP 1,4 s y CLS 0,07 |
| Recorrido con 3, 9, 16, 33 y 64 robots en cinco anchos | Sin desbordes, tampoco con la letra al doble. `axe`, a 375 y 1280, sin avisos |

Cambios respecto a lo previsto:

- **`lib/escena.ts`** decide qué se anima, qué se anuncia y cuándo se corta. Así `CE-703` se prueba jugando enteros todos los tamaños de 3 a 64 sobre esa función, y con el árbol dibujado, los de 3, 9, 16, 33 y 64.
- **«Pantalla completa» no sale en móviles**, solo a partir de 700 px.
- **En un proyector de 720 px**, el árbol se comprime para caber entero: las dos primeras rondas de 32 sitios van sin nombre.
- **El navegador de pruebas no concede la pantalla completa**, así que se simuló su respuesta. El botón de verdad se comprueba en `T720`.

## Despliegue

Cambia la imagen del frontal. Volver atrás es instalar la versión anterior, sin tocar la base de datos.

## Riesgos

- **Rendimiento en móviles modestos.** Aquí solo se puede simular. Si no llega a 30 imágenes por segundo, se reducen las partículas: es un solo número.
- **Safari.** Las vías y el `canvas` no se han probado en él. Hace falta que lo mires en un iPhone.
- **La animación es lo más fácil de alargar.** Se copia la del mockup que ya viste. Cambios de estilo, después de verla funcionando.
- **El último tramo de la bajada puede quedar fuera de la pantalla** en un móvil, porque la página no se desplaza sola. Es lo que pide `RF-713`; el anuncio dice quién ha ganado.

## Fuera de este plan

- Sonido, repetición y reproducir un torneo entero.
- Evitar que se apague la pantalla del pabellón.
- La migración (005), que va después.
