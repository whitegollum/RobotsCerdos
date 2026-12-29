# 001 · Tareas del acceso con PiarApp

> **Plan:** [plan.md](plan.md) · Los bloques A a D van en una sola rama, `feat/acceso-piarapp`: ninguno se puede usar sin los demás. Las pruebas se escriben antes que el código que comprueban. **Tú** marca lo que solo puedes hacer tú.

## En paralelo, en PiarApp

Hecho: PiarApp lo integró el 2026-12-29 (`whitegollum/PiarApp#9`) y coincide con la petición. Está desplegado y Robots ya entra con él.

- [x] **T101** **Tú:** entregar [la petición](contracts/peticion-piarapp.md) al proyecto PiarApp
- [x] **T102** Resolver sus dudas. Si cambia el contrato, corregir primero los documentos de `contracts/`

## A. Contrato y simulado

- [x] **T103** `contracts/ejemplos/`: identidad de cada perfil, persona inactiva, lista de clubes y errores
- [x] **T104** `tests/piarapp_simulado.py`, con modos de fallo, y su prueba contra los ejemplos
- [x] **T105** Variables nuevas en `config.py` y `.env.example`, con pruebas de arranque
- [x] **T106** Pruebas del cliente: cada fila de la tabla de comprobación, rol desconocido, campo nuevo y respuesta mal formada
- [x] **T107** `services/piarapp.py`

## B. Clubes

- [x] **T108** Pruebas: club nuevo, renombrado, ausente, reaparecido, lista vacía, PiarApp caído e intentos espaciados (RF-113, RF-114, RF-115)
- [x] **T109** `services/club_service.py` y `GET /api/clubes/{club_id}`

## C. Sesión y permisos

- [x] **T110** Migración `0002_sesiones` y modelos
- [x] **T111** Pruebas de `volver` con direcciones maliciosas (RF-105)
- [x] **T112** Pruebas de entrada y vuelta: recorrido correcto, cancelado, código rechazado, `state` ausente o ajeno, dos pestañas y PiarApp caído
- [x] **T113** `/api/auth/entrar` y `/api/auth/vuelta`
- [x] **T114** Pruebas de sesión con reloj controlado: 15 minutos, 4 horas, 7 días, baja, cambio de rol, salir y dos peticiones simultáneas (RF-106, RF-107, RF-108)
- [x] **T115** `dependencies.py`, `/api/auth/sesion` y `/api/auth/salir`
- [x] **T116** Pruebas de `requiere_admin`: visitante, socio, administrador, administrador de otro club, superadministrador y club inexistente (RF-104, RF-109)
- [x] **T117** *Middleware* de origen, con sus pruebas
- [x] **T118** Prueba que recorre todas las rutas y comprueba que se protegen o están en la lista de públicas, con una ruta falsa que debe detectar (CE-104)
- [x] **T119** nginx: límite de intentos, dirección real y registro sin parámetros de `/vuelta`. Comprobación en CI (RF-111)

**Control:** toda la API en verde. Te enseño los resultados.

## D. Pantallas

- [x] **T120** `lib/permisos.ts` y `lib/sesion.tsx`, con pruebas
- [x] **T121** `/entrar`, con sus errores
- [x] **T122** Zona del club: cabecera, «Entrar», nombre, aviso de no pertenencia y salir (HU-1.2, HU-1.4)
- [x] **T123** `SoloAdmin`, `/gestion` y elección de club (HU-1.1)
- [x] **T124** Sesión terminada sin perder la pantalla, y enlaces a PiarApp (RF-110)
- [x] **T125** Prueba del flujo de acceso en Vitest (`CAL-6`)
- [x] **T126** Recorrido en el navegador con el simulado: las cinco historias, a 375 px y en escritorio, con teclado y contraste AA

**Control:** puedes probarlo tú en local con las personas de ejemplo.

## E. Con el PiarApp real

El usuario dio 001 por construida el 2026-12-29, tras entrar en producción. Lo que sigue sin marcar no se ha hecho.

- [ ] **T127** Probar en local contra un PiarApp local: contraseña, cambio de rol y baja. *Sin hacer: con el simulado sí está probado*
- [ ] **T128** Pasar los ejemplos compartidos en los dos proyectos (`CAL-10`). *Sin hacer en PiarApp: allí solo se han pasado sus propias pruebas de acceso, en verde*
- [x] **T129** **Tú:** crear el DNS de `robots.cerdosvoladores.org` hacia el servidor
- [x] **T130** **Tú:** generar el secreto y ponerlo en los dos `.env` del servidor
- [x] **T131** **Tú:** desplegar, o autorizarme a hacerlo contigo
- [x] **T132** En producción: entrada con la sesión ya abierta en PiarApp, sin ella y con Google. *Sin medir: los tiempos de CE-101 y CE-103*
- [x] **T133** Actualizar `docs/` y marcar 001 como construida

**Control final:** entras en `robots.cerdosvoladores.org/clubes/1/gestion` con tu cuenta de PiarApp.
