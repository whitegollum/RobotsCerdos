# 007 · Tareas de la liga en árbol

> **Plan:** [plan.md](plan.md) · Todo va en una rama, `feat/arbol`, desde `main` con 006 ya integrada. Las pruebas se escriben antes que el código que comprueban. **Tú** marca lo que solo puedes hacer tú.

## A. Cálculo

- [x] **T701** `lib/arbol.ts`: sitios, tamaños y vías, probado de 3 a 64 robots y con cinco anchos (RF-701, RF-702)
- [x] **T702** Ramas y fase final (RF-703)
- [x] **T703** `lib/novedades.ts`: qué se anima y qué no (RF-707, RF-714)

**Control:** `npm test` en verde. Aún no se ve nada nuevo.

## B. El árbol, quieto

- [x] **T704** `Arbol`: vías, robots, pases, siguiente combate y campeón, con `--via` (RF-704, RF-705)
- [x] **T705** Ficha de un combate al tocarlo (HU-7.1)
- [x] **T706** Pestañas de ramas, «Entero» y «De cerca» (RF-702, RF-703)
- [x] **T707** Liga, Histórico y «En curso» con el árbol. Marcar y corregir desde él (HU-7.4, HU-7.5)
- [x] **T708** Borrar `Cuadro`, sus estilos y sus pruebas (RF-706)

**Control:** todo funciona sin animaciones. Se podría publicar así.

## C. Animaciones

- [x] **T709** Anuncio del ganador y de una corrección (RF-708)
- [x] **T710** Embestida y explosión (HU-7.2)
- [x] **T711** Bajada con alas por la vía, y llegada (HU-7.2)
- [x] **T712** Final, campeón y confeti
- [x] **T713** Dos seguidas, corte a mitad, otra rama, página oculta y «menos movimiento» (RF-710, RF-711)

**Control:** de 3 a 64 robots, acaba igual con animaciones, sin ellas y cortándolas (CE-703).

## D. Pabellón

- [x] **T714** Pantalla completa, con cambio de rama solo (HU-7.3)

## E. Comprobar antes de desplegar

- [x] **T715** Recorrido a 320, 375, 768, 1280 y 1920 px con 3, 9, 16, 33 y 64 robots: desbordes, `axe`, teclado y letra al 200 %
- [x] **T716** Imágenes por segundo con el procesador 4 veces más lento, y destellos (CE-702, RF-712)
- [x] **T717** Tiempo de una ventana a otra (CE-701) y primera carga con 4G lento
- [x] **T718** Poner al día la documentación

**Control:** CI en verde. Te enseño el resultado, con las animaciones, antes de desplegar.

## F. En producción

- [x] **T719** **Tú:** integrar en `main` y ejecutar `./deploy.sh`
- [ ] **T720** **Tú:** ver una victoria en tu móvil y, si puedes, en un iPhone. En un ordenador, «Pantalla completa»
- [ ] **T721** **Tú:** enseñárselo a alguien ajeno: ¿quién combate y contra quién irá el ganador? (CE-704)
- [x] **T722** Marcar 007 como construida (2026-12-30). `T720` y `T721` siguen sin confirmar
