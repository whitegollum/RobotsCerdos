# 001 · Plan del acceso con PiarApp

> **Estado:** aprobado · **Aprobado:** 2026-12-29 · **Especificación:** [spec.md](spec.md) · **Tareas:** [tasks.md](tasks.md)

## Enfoque

El lado de Robots se construye completo contra un PiarApp simulado que cumple el [contrato](contracts/peticion-piarapp.md). Así no hay que esperar a PiarApp. **No se da por terminado** hasta probarlo con el PiarApp real.

## Datos

Migración `0002_sesiones`:

**`sesiones`**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero, clave primaria | |
| `token_hash` | texto, único | SHA-256 del valor de la cookie |
| `usuario_id` | entero, con índice | El de PiarApp |
| `nombre` | texto | |
| `es_superadmin` | booleano | |
| `fecha_inicio`, `fecha_caducidad` | instante con zona | 7 días |
| `ultima_comprobacion` | instante con zona | Última respuesta válida de PiarApp |
| `ultimo_fallo` | instante con zona, opcional | Evita insistir a un PiarApp caído |

**`sesion_clubes`**: `sesion_id` (se borra con la sesión), `club_id` y `rol`. Clave primaria `(sesion_id, club_id)` y restricción a los dos roles conocidos. `club_id` no apunta a `clubes`: el rol puede llegar antes que la copia del club.

Las sesiones caducadas se borran al crear una nueva. Entrar otra vez crea otra sesión y no cierra las de otros dispositivos.

## API

| Operación | Acceso | Respuesta |
|---|---|---|
| `GET /api/auth/entrar?volver=` | Público | Redirección |
| `GET /api/auth/vuelta` | Público | Redirección |
| `GET /api/auth/sesion` | Público | `SesionResponse` |
| `POST /api/auth/salir` | Público; sin sesión no hace nada | 204 |
| `GET /api/clubes/{club_id}` | Público | `ClubResponse`: `id`, `nombre`, `logo_url` |

Las cuatro primeras siguen [robots-auth.md](contracts/robots-auth.md).

## Diseño

### Entrar y volver

- Antes de redirigir, `/entrar` consulta `/api/health` de PiarApp (3 s). Si no responde, lleva a la página de error propia en lugar de dejar a la persona ante un error del navegador (`HU-1.5`).
- El verificador y `volver` viajan en una cookie `HttpOnly` de 10 minutos, una por intento y con el `state` en el nombre: `__Host-entrada-{state}`. Que exista esa cookie **es** la comprobación de `state`. Permite dos pestañas a la vez y no hace falta otra tabla ni otra clave.
- `/vuelta` borra esa cookie, canjea el código, crea la sesión y redirige. Todo fallo acaba en `/entrar?error=cancelado|caducado|no-disponible&volver=…`. Las credenciales rechazadas se enseñan como «no disponible» y se registran como error de configuración.
- `volver` se valida al salir **y** al volver: empieza por una sola `/`, sin `\` ni caracteres de control, y no apunta a `/api`. Si no, `/`.

### Sesión

Cookie `__Host-sesion` con 32 bytes aleatorios, `HttpOnly`, `Secure`, `SameSite=Lax` y 7 días. En local funciona sin HTTPS en Chrome, Edge y Firefox, porque tratan `localhost` como seguro; en Safari, no.

`sesion_opcional`, en `dependencies.py`:

```
buscar por hash y no caducada ── no hay ──► visitante
  │
  ├─ comprobada hace menos de 15 min ─────► vale
  │
  └─ si no: bloquear la fila y mirar otra vez
        ├─ falló hace menos de 1 min ─────► decidir por el margen
        └─ preguntar a PiarApp (5 s)
              ├─ activa ──► actualizar nombre y roles ► vale
              ├─ inactiva ► borrar la sesión ► visitante
              └─ fallo ───► anotar ► decidir por el margen
margen: última comprobación hace 4 h o menos ► vale con los roles que tenía; más ► borrar la sesión
```

El bloqueo de la fila impide que una petición simultánea se cuele con un rol antiguo mientras otra comprueba. Solo hace esperar a las peticiones de esa misma sesión.

`usuario_actual` exige sesión (401). `requiere_admin` toma `club_id` de la URL y exige que el club exista y sea visible (404), y ser `administrador` de él o superadministrador (403).

Las operaciones públicas **no** llaman a `sesion_opcional`, salvo `/api/auth/sesion`. Un PiarApp lento no frena al público.

### Cliente de PiarApp

`services/piarapp.py` es el único archivo que llama a PiarApp. Usa `httpx` síncrono y valida la respuesta con Pydantic, ignorando campos nuevos y convirtiendo un rol desconocido en «sin rol». Devuelve una identidad, «inactiva» o la excepción `PiarAppNoDisponible`.

### Copia de clubes

- Se renueva al pedir un club o la sesión si la copia tiene más de 15 minutos, o si no se conoce ese club. Como mucho un intento por minuto en toda la aplicación, con 3 s de límite; las demás peticiones usan mientras la copia que haya.
- Se cuenta desde la última respuesta correcta, y no hay tareas programadas: sin visitas, no se consulta.
- Si nunca se ha podido leer la lista, se responde 503 y no «No encontramos este club».
- Una lista vacía se trata como fallo. Un club ausente pasa a `visible = false`, sin borrar nada.

### Protección de las peticiones

- **Origen:** un *middleware* rechaza con 403 todo `POST`, `PUT`, `PATCH` o `DELETE` cuya cabecera `Origin` no sea `PUBLIC_URL`.
- **Límite de intentos:** en nginx, para `/api/auth/entrar` y `/api/auth/vuelta`: 30 por minuto y dirección, con margen de 20 seguidas. Es holgado porque en un pabellón todos pueden salir por la misma dirección. Quien se pasa vuelve a `/entrar?error=demasiados`. nginx obtiene la dirección real de `X-Forwarded-For`, y solo se fía de redes privadas.

### Frontal

| Ruta | Pantalla |
|---|---|
| `/entrar` | Botón «Entrar con PiarApp» y, si viene, el error con su explicación |
| `/gestion` | Elegir club; si solo administra uno, va directo. El superadministrador ve los clubes visibles |
| `/clubes/:clubId` | Zona del club: nombre, logo, «Entrar» o nombre de la persona, y aviso si no pertenece |
| `/clubes/:clubId/gestion` | Protegida por `SoloAdmin`. Vacía hasta 002 |

- `lib/sesion.tsx` guarda la sesión en un contexto; `lib/permisos.ts` contiene la función pura `rolEnClub`.
- Para que el superadministrador elija club, `GET /api/auth/sesion` le devuelve todos los clubes visibles como `administrador`. A los demás, solo los suyos.
- Ante un 401 se enseña «Tu sesión ha terminado» con un botón que vuelve a la misma pantalla.
- Al salir se avisa de que la sesión de PiarApp sigue abierta.
- «Mi cuenta» lleva a `/perfil` de PiarApp y «Gestionar administradores», a `/clubes/{id}/miembros`.

### PiarApp simulado

`backend/tests/piarapp_simulado.py`: una aplicación FastAPI con las cinco piezas del contrato y varias personas de ejemplo. Las pruebas la usan en memoria, y se puede arrancar aparte para probar en el navegador. Se puede configurar para fallar, tardar o responder mal. No entra en la imagen de producción (`AUT-8`).

Los ejemplos de petición y respuesta viven en `contracts/ejemplos/*.json`, y PiarApp puede usar los mismos (`CAL-10`).

**Salud.** `/api/health` añade `piarapp` con el resultado de la última llamada, sin hacer ninguna (`API-12`).

## Configuración nueva

| Variable | Uso |
|---|---|
| `PIARAPP_URL` | Dirección pública, para redirigir y enlazar. HTTPS en producción |
| `PIARAPP_API_URL` | Dirección para las llamadas entre servidores. Por defecto, la pública |
| `PIARAPP_CLIENT_SECRET` | El mismo valor que `SSO_ROBOTS_CLIENT_SECRET`. Obligatorio en producción |

`PIARAPP_API_URL` solo admite HTTP si el nombre es interno de Docker (sin puntos), porque `SEG-3` exige HTTPS por Internet.

## Cobertura de requisitos

| Requisito | Dónde se cumple | Cómo se prueba |
|---|---|---|
| RF-101, RF-102 | No hay otra operación de entrada | Prueba que recorre el esquema OpenAPI: ningún campo de contraseña |
| RF-103 | Cliente de PiarApp, `sesiones` | Contrato; la base no tiene columna de correo |
| RF-104, RF-109 | `requiere_admin` | Matriz de perfiles y clubes |
| RF-105 | Validación de `volver` | Lista de direcciones maliciosas |
| RF-106 | `fecha_caducidad`, `/salir` | Reutilizar la cookie después de salir |
| RF-107, RF-108 | `sesion_opcional` | Reloj controlado: 14 y 16 minutos; 3 h 59 min y 4 h 1 min |
| RF-110 | Frontal | Vitest |
| RF-111 | nginx | Trabajo `imagenes` de CI |
| RF-112 | Lo público no usa la sesión | Con el simulado apagado |
| RF-113, RF-114, RF-115 | Copia de clubes | Club nuevo, renombrado, ausente e inexistente |
| CE-102 | Igual que RF-102 | La misma prueba |
| CE-101 | — | Cronómetro, con el PiarApp real |
| CE-103 | — | Cambio de rol con el PiarApp real |
| CE-104 | `ORG-9` | Prueba que recorre todas las rutas registradas |

La prueba que recorre las rutas incluye una ruta falsa sin proteger, para demostrar que la detecta (`CAL-8`).

## Comprobación contra la constitución

| Reglas | Cómo se cumplen |
|---|---|
| `AUT-1` a `AUT-8` | Todo el diseño; el simulado vive en `tests/` |
| `ORG-3` a `ORG-11` | `dependencies.py` y la copia de clubes |
| `SEG-6`, `SEG-9`, `SEG-17`, `SEG-18` | Cookie, nginx, origen y `volver` |
| `CFG-6` | Se registran identificadores. nginx no anota los parámetros de `/api/auth/vuelta`, que llevan el código |
| `ARQ-4`, `ARQ-7` | Crear la sesión y sus roles es una transacción; endpoints con `def` |
| `DAT-9` | Un único `ahora()` en UTC, que las pruebas sustituyen |

**Excepciones:** ninguna.

## Riesgos

- **El PiarApp real se desvía del contrato.** Los ejemplos compartidos lo detectan antes. La prueba conjunta es un bloque propio.
- **Un fallo de configuración parece una caída de PiarApp.** Se distingue en el registro, y los administradores tendrían 4 horas para darse cuenta: por eso se anota como error, no como aviso.
- **Quien deja un móvil con PiarApp abierto permite entrar en Robots.** La pantalla «Continuar como…» lo hace visible, pero no lo impide.

## Fuera de este plan

La portada con los clubes activos (`RF-413`) y las pantallas públicas del torneo son de 004. La zona del club nace aquí solo con cabecera y sesión.
