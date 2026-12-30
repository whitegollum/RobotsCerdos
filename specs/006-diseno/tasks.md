# 006 · Tareas del diseño como PiarApp

> **Plan:** [plan.md](plan.md) · Todo va en una rama, `feat/diseno`. Las pruebas se escriben antes que el código que comprueban. **Tú** marca lo que solo puedes hacer tú.

## A. API y base de datos

- [ ] **T601** Migración `0005`: `dibujo` en los participantes, con los que ya hay completados. Prueba con datos anteriores, y al deshacerla. Pasos para volver atrás en `docs/despliegue.md`
- [ ] **T602** `dibujo` al sortear y en las respuestas (RF-611)
- [ ] **T603** Marcador de un robot: pruebas y código (RF-612)
- [ ] **T604** Tipos del frontal

**Control:** `pytest` en verde.

## B. Aspecto y menú

- [ ] **T605** Colores y letra de PiarApp, con la prueba de contraste (RF-601, RF-602, RF-603)
- [ ] **T606** Partir la hoja de estilos y rehacer tarjetas, botones, campos, diálogos y avisos
- [ ] **T607** `DibujoRobot` (RF-611)
- [ ] **T608** Menú único, abajo y lateral, con los avisos por encima (RF-605, RF-606, RF-608)
- [ ] **T609** Direcciones de hoy (RF-607)

**Control:** todas las pantallas de hoy funcionan con el aspecto nuevo.

## C. Pantallas públicas

- [ ] **T610** Torneo: duelo, progreso y resultados sin saltos (HU-6.2, RF-609, RF-610)
- [ ] **T611** Liga con el cuadro actual
- [ ] **T612** Robots: cuadrícula, buscador y ficha (HU-6.4, RF-612, RF-613)
- [ ] **T613** Histórico, portada, «Entrar» y páginas de error

**Control:** puedes recorrerlo tú en local.

## D. Dirigir

- [ ] **T614** «En curso»: dos botones y pausa al cambiar de combate (HU-6.3, RF-614)
- [ ] **T615** «Preparar» y las pantallas que cuelgan de ella (RF-615)
- [ ] **T616** Cartel impreso, sin cambios

**Control:** un torneo de 9 robots completo, con una corrección, desde el móvil.

## E. Comprobar antes de desplegar

- [ ] **T617** Recorrido a 320, 375, 1280 y 1920 px, con 3, 9 y 64 robots: desbordes, saltos, `axe`, teclado y letra al 200 % (CE-601, CE-603)
- [ ] **T618** 4G lento simulado (CE-602)
- [ ] **T619** Borrar lo que ya no se usa y poner al día la documentación

**Control:** CI en verde. Te enseño el resultado antes de desplegar.

## F. En producción

- [ ] **T620** **Tú:** integrar en `main` y ejecutar `./deploy.sh`
- [ ] **T621** **Tú:** abrirlo en tu móvil, y en un iPhone si puedes. El menú no tapa nada
- [ ] **T622** **Tú:** marcar un combate desde «Dirigir»
- [ ] **T623** Marcar 006 como construida
