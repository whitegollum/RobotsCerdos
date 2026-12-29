# Lado de Robots en el acceso con PiarApp

> **Versión:** 1 · **Fecha:** 2026-12-29 · **Especificación:** [001](../spec.md) · **Lo que hace PiarApp:** [petición](peticion-piarapp.md)

## Operaciones propias

| Operación | Comportamiento |
|---|---|
| `GET /api/auth/entrar?volver=/clubes/1/gestion` | Comprueba que PiarApp responde (`/api/health`, que ya existe), genera `state` y verificador, los guarda 10 minutos ligados al navegador y redirige a `/autorizar` de PiarApp |
| `GET /api/auth/vuelta` | Comprueba `state`, canjea el código, crea la sesión y redirige a `volver` si es una ruta interna |
| `GET /api/auth/sesion` | `{ "usuario": null }` sin sesión; con ella, nombre, `es_superadmin` y clubes con su rol |
| `POST /api/auth/salir` | Revoca la sesión y borra la cookie. `204` |

## Comprobación periódica de la persona

| PiarApp responde | Robots |
|---|---|
| `200` con `activo: true` | Actualiza nombre, `es_superadmin` y roles |
| `200` con `activo: false` | Cierra la sesión |
| `400`, `401`, `403` o `404` | Problema de configuración o de versión: lo registra como error y aplica el margen de 4 horas |
| Fallo de red, tiempo agotado (5 s), `5xx` o respuesta que no cumple el contrato | Aplica el margen de 4 horas |

## Lista de clubes

- Se guarda una copia local con nombre y logo, y se renueva como mucho cada 15 minutos.
- Si PiarApp falla o devuelve una lista vacía, se conserva la copia.
- Un club que deja de aparecer en una lista correcta queda oculto: su zona no se ve ni se gestiona, y sus datos no se borran. Si reaparece, vuelve tal como estaba.
- El logo se muestra desde PiarApp. Si no carga, se usa el de Robots.

## Pruebas (`CAL-10`)

Con un PiarApp simulado que cumple la petición:

- [ ] `state` ausente, de otro navegador o caducado: no se crea sesión
- [ ] `volver=https://otra-web.com` y `volver=//otra-web.com` acaban en el inicio
- [ ] Administrador del club 1 y socio del 4: gestiona el 1 y no el 4
- [ ] Cambio de rol, baja del club y baja de PiarApp: se aplican en la siguiente comprobación
- [ ] Cada fila de la tabla de comprobación, con el margen antes y después de 4 horas
- [ ] La lista vacía no oculta los clubes
