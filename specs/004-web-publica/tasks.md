# 004 · Tareas de la web pública

> **Plan:** [plan.md](plan.md) · Todo va en una rama, `feat/web-publica`. Las pruebas se escriben antes que el código que comprueban. **Tú** marca lo que solo puedes hacer tú.

## A. API

- [x] **T401** `GET /api/clubes`: pruebas y código. Actividad, orden, clubes ocultos y límite (RF-413)
- [x] **T402** Renovar la copia de los clubes en segundo plano, con pruebas de PiarApp lento y caído
- [x] **T403** Fotos pequeñas: crear, eliminar, completar al arrancar y `foto_mini_url`
- [x] **T404** Campos exactos de las respuestas públicas (RF-408) y tipos del frontal

**Control:** `pytest` en verde.

## B. Directo

- [x] **T405** Sondeo en `useApi`: intervalo, página oculta, vuelta, reconexión, versiones antiguas y hora de los datos (RF-402, RF-407)
- [x] **T406** Pantalla del directo: siguiente combate, progreso, cuadro y campeón (HU-4.1, RF-404, RF-405)
- [x] **T407** Torneo que termina, se borra o se sustituye con la página abierta; sin torneo en directo y club sin actividad
- [x] **T408** Actualización automática en la gestión. Lo que se confirma es lo que se leyó
- [x] **T409** Caché de 1 segundo en nginx, que quien tiene sesión se salta (CE-402)

**Control:** marcar en un dispositivo y verlo en otro.

## C. El resto de la zona

- [x] **T410** Menú de la zona, títulos de página y «Entrar» discreto (HU-4.6, RF-410)
- [x] **T411** Portada (HU-4.6, RF-413)
- [x] **T412** Histórico y cuadro de un finalizado, con la lista compartida con la gestión (HU-4.2)
- [x] **T413** Robots con fotos pequeñas, y Liga en la zona y en la gestión (HU-4.3, HU-4.7, RF-414)
- [x] **T414** Cuadro en columnas desde 900 px (HU-4.4)
- [x] **T415** Cartel con QR (HU-4.5, RF-411)

**Control:** puedes recorrerlo tú en local con las personas de ejemplo.

## D. Comprobar antes de desplegar

- [x] **T416** Recorrido en el navegador a 375 × 667, en escritorio y a 1920 px, con 3, 9 y 64 robots: saltos, cortes de red, `axe` y teclado (RF-403, RF-406, CE-403)
- [x] **T417** 4G lento simulado (CE-401) y ensayo con 200 y 600 espectadores (CE-402)
- [x] **T418** CI: caché, salto con sesión, `GET /api/clubes` y foto pequeña a través de nginx

**Control:** CI en verde. Te enseño el resultado antes de desplegar.

## E. En producción

- [x] **T419** **Tú:** integrar en `main` y ejecutar `./deploy.sh`
- [ ] **T420** **Tú:** con un móvil sin sesión, seguir un torneo que marcas desde otro. *La web funciona en producción, con un torneo en directo; falta confirmar esta prueba con dos móviles*
- [ ] **T421** **Tú:** imprimir el cartel y escanear el QR. *Sin confirmar en papel; las pruebas leen el código*
- [x] **T422** Marcar 004 como construida

**Control final:** alguien sin cuenta escanea el cartel y sigue un torneo hasta el campeón.
