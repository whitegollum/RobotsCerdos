# 003 · Tareas de los torneos

> **Plan:** [plan.md](plan.md) · Todo va en una rama, `feat/torneos`. Las pruebas se escriben antes que el código que comprueban. **Tú** marca lo que solo puedes hacer tú.

## A. El cuadro

- [x] **T301** Pruebas y código de `cuadro.sortear`: todos los tamaños de 3 a 64 y reparto en 10.000 sorteos (RF-303, RF-304, CE-303, CE-304)
- [x] **T302** Pruebas y código de `marcar`, `se_perderian`, `siguiente` y `campeon`, con correcciones en cuadros a medias (RF-308 a RF-312)
- [x] **T303** Migración `0004_torneos` y modelos, con una prueba por cada restricción

**Control:** `pytest` en verde.

## B. Operaciones

- [x] **T304** Crear: pruebas de límites, robots repetidos, nombres, confirmación y fallo en cada paso (RF-301, RF-302, RF-305 a RF-307)
- [x] **T305** `schemas/torneo.py`, `services/torneo_service.py` y `routes/torneos.py`: crear, nombre libre y lecturas
- [x] **T306** Marcar y corregir: versión, confirmación y doble pulsación (RF-308 a RF-313)
- [x] **T307** Finalizar, borrar e histórico por páginas (RF-315 a RF-318)
- [x] **T308** Pruebas con conexiones reales a la vez: dos altas, dos marcas, marcar y finalizar, crear y borrar un robot
- [x] **T309** Permisos y aislamiento de todas las operaciones, y registro (RF-319, `CFG-8`)

**Control:** toda la API en verde. Te enseño los resultados.

## C. Lo pendiente de los robots

- [x] **T310** Cambios de un robot durante y después del torneo, y rechazo de borrar al que compite (RF-206, RF-207, RF-208, CE-202)
- [x] **T311** No eliminar una foto que use un torneo, y eliminarla cuando ya no la use nadie (RF-210)

**Control:** 002 queda completa y se quita la salvedad de su cabecera.

## D. Pantallas

- [x] **T312** Tipos regenerados y `lib/cuadro.ts`, con pruebas
- [x] **T313** Menú de gestión y entrada donde toca (HU-3.5)
- [x] **T314** Nuevo torneo: elegir, escribir, contar, nombre propuesto y confirmación (HU-3.1)
- [x] **T315** Cuadro: marcar, corregir con confirmación, campeón y finalizar (HU-3.2 a HU-3.4, RF-314)
- [x] **T316** Torneos finalizados: lista y borrado (HU-3.6)
- [x] **T317** Recorrido en el navegador a 375 px y en escritorio, con 3, 9 y 64 robots: fallos de red, doble pulsación, dos pestañas, teclado y contraste AA

**Control:** puedes probarlo tú en local con las personas de ejemplo.

## E. Antes de desplegar

- [x] **T318** CI: crear, marcar y finalizar un torneo a través de nginx, y comprobar que sigue tras desplegar y tras recuperar la copia

**Control:** CI en verde. Te enseño el resultado antes de desplegar.

## F. En producción

- [x] **T319** **Tú:** integrar en `main` y ejecutar `./deploy.sh`
- [ ] **T320** **Tú:** desde tu móvil, crear un torneo de 16 robots de la lista y medir el tiempo (CE-301), y jugarlo entero (CE-302). *En producción se ha jugado entero uno de 14 robots y se ha finalizado con su campeón; falta el tiempo que se tarda en crear uno de 16 desde el móvil*
- [x] **T321** Marcar 003 como construida

**Control final:** un torneo jugado desde el móvil hasta el campeón, finalizado y borrado.
