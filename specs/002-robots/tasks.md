# 002 · Tareas de los robots

> **Plan:** [plan.md](plan.md), pendiente de aprobar · Todo va en una rama, `feat/robots`. Las pruebas se escriben antes que el código que comprueban. **Tú** marca lo que solo puedes hacer tú.

## A. Fichas

- [ ] **T201** Pruebas y código de `utils/nombres.py`: espacios, mayúsculas, tildes, emojis, controles y longitud (RF-202, RF-203)
- [ ] **T202** Migración `0003_robots` y modelo
- [ ] **T203** Pruebas de lista, alta, cambio de nombre y borrado: caso correcto, 401, 403, 404, 409, 422 y aislamiento (RF-201, RF-211)
- [ ] **T204** `schemas/robot.py`, `services/robot_service.py` y `routes/robots.py`
- [ ] **T205** Prueba de dos altas simultáneas con el mismo nombre, con dos conexiones reales, y del límite de 500

**Control:** `pytest` en verde.

## B. Fotos

- [ ] **T206** Pillow en `requirements.txt` y `CARPETA_FOTOS` en `config.py`, con prueba de arranque sin permiso de escritura
- [ ] **T207** Pruebas de `foto_service`: formatos, orientaciones, colores, metadatos, tamaño y archivos que se rechazan (RF-204, RF-205)
- [ ] **T208** `services/foto_service.py`
- [ ] **T209** Pruebas de `PUT …/foto`: permisos antes de leer, corte a los 10 MB, fallo al guardar y archivos que quedan (RF-210)
- [ ] **T210** Operación de la foto y `GET /uploads/robots/{archivo}`, con sus cabeceras y su caché

**Control:** toda la API en verde. Te enseño los resultados.

## C. Pantallas

- [ ] **T211** Tipos regenerados, `api.subir` y `lib/robots.ts` (orden y comprobación previa de la foto), con pruebas
- [ ] **T212** `Dialogo` y avisos de resultado, con pruebas de teclado y foco
- [ ] **T213** Gestión de robots: añadir, renombrar, cambiar foto y borrar (HU-2.1, HU-2.2, RF-209)
- [ ] **T214** Lista pública y accesos desde la zona del club y la gestión (HU-2.3)
- [ ] **T215** Recorrido en el navegador a 375 px y en escritorio: fallos de red, nombres raros, teclado y contraste AA

**Control:** puedes probarlo tú en local con las personas de ejemplo.

## D. Despliegue

- [ ] **T216** Volumen, carpeta en la imagen y nginx: tamaño, límite de subidas, errores en JSON y `blob:`
- [ ] **T217** `deploy.sh` guarda las fotos, y `docs/` explica cómo recuperarlas
- [ ] **T218** CI: subir una foto a través de nginx, pasarse del tamaño y del límite, desplegar dos veces sin perder fotos y recuperar la copia

**Control:** CI en verde. Te enseño el resultado antes de desplegar.

## E. En producción

- [ ] **T219** **Tú:** integrar en `main` y ejecutar `./deploy.sh`
- [ ] **T220** **Tú:** añadir un robot con foto desde tu móvil y medir el tiempo (CE-201)
- [ ] **T221** Marcar 002 como construida

**Control final:** el robot se ve, con su foto, en `robots.cerdosvoladores.org/clubes/1/robots` sin haber entrado.
