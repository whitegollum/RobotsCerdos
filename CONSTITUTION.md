# Constitución de Robots Cerdos Voladores

> **Versión:** 2.0.0 · **Aprobada:** 2026-12-30 (la 1.0.0, el 2026-12-29) · **Origen:** constitución de PiarApp 1.1.1 (commit `699b47a`)

Este documento fija las reglas del proyecto y manda sobre cualquier otra guía, plan o costumbre. Está escrito para personas y para agentes de código.

**Cómo leerlo**

- **DEBE / NO DEBE**: obligatorio. Saltárselo exige una excepción registrada (sección 13).
- **DEBERÍA**: opción por defecto. Se puede cambiar explicando el motivo en el PR.
- Los identificadores que ya existen en PiarApp (`SEG-1`, `DAT-8`…) tratan aquí el mismo asunto, adaptado a este proyecto. Si falta un número, esa regla no se aplica aquí. Las reglas propias usan los prefijos `SDD` y `AUT`, o números que PiarApp no tiene.
- El anexo A explica qué cambia respecto a PiarApp y por qué.

---

## 0. Ficha del proyecto

| Dato | Valor |
|---|---|
| Nombre | Robots Cerdos Voladores |
| Propósito | Sortear, dirigir y mostrar en directo los torneos de combates de robots de cada club |
| Organización: la unidad que aísla los datos | El club, con el mismo identificador que en PiarApp. Cada uno tiene su zona: `/clubes/1` |
| Identidad y roles | Los de PiarApp (`app2.cerdosvoladores.org`). Esta aplicación no tiene cuentas propias |
| Perfiles | Visitante, `socio` y `administrador`, en cada club (sección 4) |
| Idioma del dominio y de la interfaz | Español |
| Zona horaria | `Europe/Madrid` |
| Dato que nunca puede verse desactualizado | El siguiente combate y los ganadores del torneo en directo |
| Módulos opcionales | Archivos (fotos de robots). Sin correo, tareas programadas, IA ni acceso con Google propio |
| Dominio público y proxy | `robots.cerdosvoladores.org`, detrás de Traefik |

---

## 1. Principios

1. **La especificación va primero.** No se programa nada que no esté en una especificación aprobada.
2. **PiarApp dice quién eres; esta aplicación decide qué puedes hacer con un torneo.** Ni una contraseña pasa por aquí.
3. **El servidor decide.** Permisos, sorteo, avance del cuadro y validación viven en la API. El frontal los repite solo para ayudar.
4. **Los datos de un club no los toca otro.** Lo público de cada club se ve; gestionarlo es solo de sus administradores.
5. **El torneo no se para.** El día del evento, un fallo de PiarApp o de la red no puede impedir seguir marcando ganadores a quien ya había entrado.
6. **Monolito modular.** Una API, una base de datos y un frontal.
7. **Una forma de hacer cada cosa.** Un cliente HTTP, un sistema de migraciones, un módulo de permisos.
8. **Fallar de forma visible.** Un error se propaga, se registra y se muestra. No se tapa.
9. **Lo mínimo que funciona.** Cada dependencia y cada abstracción se justifican por un uso actual.

---

## 2. Desarrollo guiado por especificaciones

```
constitución ──► spec.md ──► plan.md ──► tasks.md ──► código y pruebas
                   ▲ aprueba   ▲ aprueba
                 el usuario   el usuario
```

- **SDD-1.** Cada funcionalidad vive en `specs/NNN-nombre/`. `spec.md` dice **qué** y **por qué**, sin tecnología; `plan.md`, **cómo**; `tasks.md`, los pasos; `contracts/`, los acuerdos con otros sistemas. El esqueleto (`specs/000-esqueleto/`) no tiene `spec.md`: no aporta comportamiento, y lo que se le exige está en esta constitución.
- **SDD-2.** NO DEBE empezarse un plan sin su especificación aprobada, ni el código sin su plan aprobado. La aprobación la da el usuario, y se anota en la cabecera con su fecha.
- **SDD-3.** Los requisitos (`RF-…`) son comprobables y tienen un número que no se reutiliza. Cada uno DEBE quedar cubierto por al menos una prueba o una comprobación manual descrita, citando su número.
- **SDD-4.** Lo que no está claro se marca como decisión pendiente en `specs/README.md`, con una propuesta. No se inventa en silencio.
- **SDD-5.** Si al programar cambia el comportamiento acordado, primero se corrige la especificación, en el mismo PR.
- **SDD-6.** `plan.md` incluye una comprobación contra esta constitución: qué reglas toca y qué excepciones necesita.

---

## 3. Tecnología, estructura y capas

| Capa | Elección |
|---|---|
| API | Python, FastAPI, Uvicorn |
| Datos | SQLAlchemy 2, Alembic, Pydantic 2 y `pydantic-settings` |
| Base de datos | PostgreSQL en todos los entornos |
| Autenticación | Delegada en PiarApp; sesión propia en el servidor |
| Frontal | React, TypeScript estricto, Vite, React Router |
| Estilos | CSS propio con variables; iconos `lucide-react` |
| Pruebas | `pytest` y `httpx` en la API, Vitest en el frontal |
| Despliegue | Docker Compose, nginx, Traefik |

- **TEC-1.** Se empieza con versiones estables con soporte, fijadas de forma exacta (`package-lock.json` y `npm ci` en Node). Las de PiarApp no se copian a ciegas.
- **TEC-2.** NO DEBE haber dependencias sin uso.
- **TEC-3.** Las dependencias de pruebas van separadas de las de producción.
- **TEC-4.** No se añade gestor de estado, librería de componentes ni framework CSS mientras basten contexto, *hooks* y CSS propio.
- **TEC-5.** Las versiones de Python y Node DEBEN fijarse en el repositorio y ser las mismas en local, CI y Docker.
- **TEC-6.** NO DEBE usarse SQLite, ni siquiera en pruebas: las garantías del cuadro dependen de bloqueos y restricciones de PostgreSQL.

```
/
├── CONSTITUTION.md
├── README.md
├── docker-compose.yml         # producción
├── docker-compose.local.yml   # pila local, con datos desechables
├── .env.example
├── specs/
├── docs/
├── backend/
│   ├── alembic/versions/
│   ├── app/
│   │   ├── main.py            # ensamblado
│   │   ├── config.py          # única lectura del entorno
│   │   ├── dependencies.py    # sesión y permisos
│   │   ├── database/  models/  schemas/  routes/  services/  utils/
│   ├── scripts/
│   ├── tests/
│   └── Dockerfile
└── frontend/
    ├── src/  (App.tsx, lib/, components/, pages/, styles.css)
    ├── nginx.conf.template
    └── Dockerfile
```

| Capa | Hace | No hace |
|---|---|---|
| `routes` | Recibe la petición, exige permisos, llama al servicio, devuelve el esquema | Consultas, reglas, `commit` |
| `services` | Reglas, consultas, transacciones, llamadas a PiarApp | Conocer `Request`, `HTTPException` o códigos HTTP |
| `models` | Tablas, relaciones, restricciones | Lógica de aplicación |
| `schemas` | Validar la entrada y dar forma a la salida | Acceder a la base de datos |

- **ARQ-1.** Cada funcionalidad es un corte vertical con el mismo nombre en cada capa.
- **ARQ-2.** Las rutas NO DEBEN consultar la base de datos.
- **ARQ-3.** Los servicios comunican los fallos con excepciones de dominio (`NoEncontrado`, `ReglaIncumplida`, `Conflicto`) que `main.py` traduce a HTTP en un solo sitio.
- **ARQ-4.** Un caso de uso es una transacción. Crear un torneo (torneo, participantes, cuadro y pases directos) o corregir un ganador se guarda entero o no se guarda.
- **ARQ-5.** El sorteo y el avance del cuadro son funciones puras, sin base de datos ni HTTP, y ahí se prueban.
- **ARQ-6.** Un archivo DEBERÍA dividirse al pasar de unas 400 líneas o al mezclar dos áreas.
- **ARQ-7.** Los endpoints que usan la base de datos se declaran con `def`; `async def` se reserva para E/S asíncrona real.

---

## 4. Identidad, sesión y permisos

**Acceso delegado**

- **AUT-1.** PiarApp es la **única** fuente de identidad. NO DEBE haber registro, contraseñas, recuperación, invitaciones ni lista de administradores en esta aplicación.
- **AUT-2.** La contraseña de PiarApp solo se escribe en PiarApp. NO DEBE haber aquí un formulario que la pida, ni un endpoint que la reciba o la reenvíe.
- **AUT-3.** La entrada es por redirección con código de un solo uso, `state` y PKCE. El código se canjea de servidor a servidor. Ningún token de sesión de PiarApp llega a esta aplicación.
- **AUT-4.** NO DEBE compartirse la `SECRET_KEY`, la base de datos ni el almacenamiento del navegador de PiarApp. El único punto de contacto es el contrato de `specs/001-acceso-piarapp/contracts/`.
- **AUT-5.** Una persona se identifica por su `id` de PiarApp, **nunca** por su correo ni por su nombre. De PiarApp solo se guarda lo que se usa: `id`, nombre visible, si es superadministrador y rol en cada club.
- **AUT-6.** Los roles se vuelven a comprobar en PiarApp como mucho cada 15 minutos de uso. Si la persona ya no está activa, la sesión se cierra; si cambió de rol, se aplica el nuevo.
- **AUT-7.** Si PiarApp no responde, no se abren sesiones nuevas, pero las abiertas conservan sus roles hasta 4 horas después de la última comprobación correcta. Vale para fallos de red, errores 5xx y rechazo de las credenciales de esta aplicación; si PiarApp contesta sobre la persona, su respuesta se aplica siempre.
- **AUT-8.** NO DEBE existir un acceso alternativo («modo desarrollo», usuario de emergencia) en el código de la aplicación. Las pruebas usan un PiarApp simulado que vive en `tests/`.

**Clubes y perfiles**

El club es la unidad que aísla los datos. Cada club de PiarApp tiene su zona, con el mismo identificador: `/clubes/1`. En las reglas `ORG-*`, «organización» equivale a club, y `org_id`, a `club_id`.

| En PiarApp | En la zona de ese club | Puede |
|---|---|---|
| Sin sesión, o invitado con QR | Visitante | Ver todo lo público |
| Cuenta sin pertenencia activa a ese club | Visitante identificado | Lo mismo |
| `socio` activo del club | `socio` | Lo mismo, con su nombre en pantalla |
| `administrador` activo del club | `administrador` | Gestionar los robots y torneos **de ese club** |
| Superadministrador | `administrador` en todos | Gestionar los de cualquier club |

- **ORG-2.** Toda tabla con datos de un club DEBE tener `club_id` obligatorio, con índice, o colgar de una que lo tenga.
- **ORG-3.** El club va siempre en la ruta: `/clubes/{club_id}/…` en la web y `/api/clubes/{club_id}/<recurso>/{id}` en la API.
- **ORG-4.** Toda lectura, edición y borrado DEBE filtrar por `id` **y** `club_id` en la misma consulta. Un elemento de otro club es un 404. Las referencias entre tablas (un robot en un torneo) DEBEN ser del mismo club, también en la base de datos.
- **ORG-5.** Los permisos DEBEN estar en un solo módulo, como dependencias de FastAPI: `sesion_opcional`, `usuario_actual`, `requiere_admin` del club de la URL.
- **ORG-6.** Solo cuenta la pertenencia activa, también para administradores.
- **ORG-7.** Los roles son un `Enum` único. Un rol que llega de PiarApp y no se conoce se trata como «sin rol», nunca como administrador.
- **ORG-8.** El superadministrador es un indicador global, no un rol de club. Su alcance se define en `requiere_admin`, no en cada endpoint.
- **ORG-9.** Denegar por defecto: todo endpoint exige administrar el club de la URL salvo que esté en la lista explícita de públicos o de sesión. Una prueba recorre todas las rutas y lo comprueba.
- **ORG-10.** Ocultar un botón no es un permiso.
- **ORG-11.** Los clubes no se crean, editan ni borran aquí. Se guarda una copia de su nombre y su logo para que la web pública funcione aunque PiarApp esté caído.

---

## 5. Contrato de la API

- **API-1.** Todo cuelga de `/api`. Recursos en plural, `kebab-case` y en español.
- **API-2.** Cada recurso tiene `XCreate`, `XUpdate` (aplicado con `exclude_unset=True`) y `XResponse`.
- **API-3.** `XUpdate` DEBE tener los mismos límites que `XCreate`. Los valores cerrados se declaran con `Enum` o `Literal`.
- **API-4.** Todo endpoint DEBE declarar un `response_model` concreto, nunca `dict` ni `list` sin tipo.
- **API-5.** Códigos: 200 lectura y edición, 201 creación, 204 borrado, 400 regla incumplida, 401 sin sesión válida, 403 sin permiso, 404 no existe, 409 conflicto, 422 validación, 500 fallo interno, 503 PiarApp no disponible al entrar.
- **API-6.** Los errores son siempre `{"detail": …}`: un texto que se puede enseñar, o la lista de validación de FastAPI en los 422.
- **API-7.** El manejador de errores 422 NO DEBE volver a leer el cuerpo ni registrar los valores recibidos.
- **API-8.** Los errores 500 devuelven un texto genérico; el detalle va solo al registro.
- **API-9.** Todo listado DEBE tener límite por defecto y máximo.
- **API-10.** Las acciones que no son edición de campos son un `POST` con verbo: `/clubes/{club_id}/torneos/{id}/finalizar`.
- **API-11.** Los archivos se devuelven con ruta relativa (`/uploads/…`).
- **API-12.** `GET /api/health` DEBE comprobar la base de datos. El estado de PiarApp se informa, pero no hace fallar la comprobación.
- **API-13.** Las respuestas públicas NO DEBEN incluir datos de personas, tampoco quién creó o editó algo.

---

## 6. Datos y migraciones

- **DAT-1.** Alembic es la **única** vía para cambiar el esquema.
- **DAT-2.** La migración inicial describe las tablas con `op.create_table`, sin depender de los modelos.
- **DAT-3.** Las migraciones se aplican antes de servir tráfico, y si fallan la aplicación NO DEBE arrancar.
- **DAT-4.** Una migración publicada no se edita; se añade otra. Cada una se revisa a mano.
- **DAT-5.** Las pruebas DEBEN ejecutar `alembic upgrade head` desde una base vacía.
- **DAT-7.** Los modelos se importan en un único sitio (`models/__init__.py`).
- **DAT-8.** Las reglas de integridad se declaran también en la base de datos. En particular: un solo torneo en directo por club, posiciones únicas en el cuadro y nombres de robot únicos en cada club, sin distinguir mayúsculas.
- **DAT-9.** Los instantes se guardan en UTC con zona. `utcnow()` y `now()` sin zona están prohibidos.
- **DAT-10.** Las tablas de robots y torneos llevan `fecha_creacion` y `fecha_actualizacion`.
- **DAT-12.** Conexión con `pool_pre_ping` y `pool_recycle`.
- **DAT-13.** Hay copia diaria de la base de datos y de las fotos, y la restauración se ensaya antes de retirar el sistema anterior.
- **DAT-14.** El histórico no cambia solo: un torneo finalizado conserva los nombres y las fotos que tenía al cerrarse.
- **DAT-15.** Todo cambio en el cuadro bloquea el torneo mientras se aplica, y rechaza con 409 lo que llega de una pantalla desactualizada.

---

## 7. Seguridad

- **SEG-1.** Ningún secreto entra en el repositorio, ni direcciones internas o contraseñas en scripts.
- **SEG-2.** Un escáner de secretos DEBE ejecutarse en CI. Un secreto publicado se revoca: borrarlo del historial no basta.
- **SEG-3.** La aplicación NO DEBE arrancar en producción con un secreto vacío o de ejemplo, ni con direcciones de PiarApp sin HTTPS.
- **SEG-6.** La sesión es un identificador aleatorio en una cookie `HttpOnly`, `Secure`, `SameSite=Lax` y sin `Domain`. En el servidor se guarda solo su *hash*, caduca a los 7 días y se revoca al salir. El navegador NO DEBE guardar credenciales en `localStorage`.
- **SEG-9.** La entrada, la vuelta de PiarApp y las subidas DEBEN tener límite de intentos por dirección, tomada bien detrás de Traefik y nginx.
- **SEG-13.** Las fotos se validan por su contenido real, se vuelven a codificar en el servidor (lo que elimina la ubicación GPS y otros metadatos), y se guardan con nombre aleatorio y extensión elegida por el servidor. SVG y HTML se rechazan. La carpeta se sirve con `nosniff` y `Content-Security-Policy: sandbox`.
- **SEG-15.** Sin CORS: frontal y API comparten origen. nginx añade `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`. NO DEBE cargarse código desde una CDN.
- **SEG-16.** Los contenedores se ejecutan con un usuario sin privilegios.
- **SEG-17.** Toda petición que modifica datos DEBE comprobar la cabecera `Origin`, porque la sesión va en una cookie.
- **SEG-18.** Tras entrar o salir solo se redirige a rutas internas de esta aplicación.

---

## 8. Configuración y registro

- **CFG-1.** Solo `config.py` lee el entorno, mediante una clase `Settings`.
- **CFG-2.** Toda variable aparece en `.env.example` una sola vez, con comentario y sin valor real.
- **CFG-5.** Lo que Vite incrusta (`VITE_*`) es público. Ahí no va ningún secreto.
- **CFG-6.** Se registra con `logging`, nunca con `print`. Se anotan identificadores, no nombres, códigos, cookies ni secretos.
- **CFG-7.** Un `except` solo captura lo que sabe tratar. Capturar `Exception` se limita a las fronteras y siempre registra la traza.
- **CFG-8.** Crear, finalizar y borrar un torneo, marcar o corregir un ganador y borrar un robot dejan en el registro quién (`id`), en qué club, qué y cuándo.

---

## 9. Frontal

- **WEB-1.** `lib/api.ts` es el **único** archivo que llama a la API.
- **WEB-3.** Un fallo del servidor o de la red no cierra la sesión; un 401, sí, y ofrece volver a entrar sin perder la pantalla.
- **WEB-4.** Los errores se convierten en un `ApiError` con estado y un mensaje legible.
- **WEB-5.** Las lecturas usan un único *hook* (`useApi`) que descarta respuestas antiguas.
- **WEB-6.** Toda pantalla con datos resuelve cuatro estados: cargando, error con reintento, vacío y contenido.
- **WEB-7.** Toda acción bloquea su botón mientras se ejecuta y avisa del resultado. Lo irreversible pide confirmación diciendo qué se pierde.
- **WEB-9.** El estado compartido va en contextos pequeños: sesión, avisos y club actual. Lo demás es local.
- **WEB-10.** Las rutas se declaran en `App.tsx`; las de gestión cuelgan de una ruta padre `SoloAdmin` y se cargan con `lazy`.
- **WEB-11.** Las URL que salen en QR son un contrato: no cambian sin redirección. Incluye las de la web anterior.
- **WEB-12.** Los datos en vivo se consultan por sondeo, solo con la pestaña visible y también al volver a ella. Si se pierde la conexión, se indica. WebSocket solo si el sondeo no basta.
- **WEB-14.** TypeScript en modo `strict`. Los tipos de la API DEBERÍAN generarse desde OpenAPI.
- **WEB-15.** Las reglas y las fechas se extraen a funciones puras en `lib/`, y ahí se prueban.
- **WEB-17.** NO DEBE construirse HTML ni JavaScript concatenando textos: un robot puede llamarse `D'Artagnan <3`.

---

## 10. Experiencia de uso

- **UX-1.** Primero el móvil: el público mira el cuadro de pie en un pabellón, y quien arbitra marca ganadores con el pulgar.
- **UX-2.** Colores, radios y tipografía son variables CSS en `:root`. Se parte de la imagen de PiarApp v2 y del logo del club. Los valores se copian aquí: un cambio en PiarApp no altera esta web.
- **UX-3.** Una acción principal por tarjeta o pantalla. La gestión va aparte de lo público.
- **UX-4.** Los errores de formulario se muestran en el propio formulario y sin perder lo escrito.
- **UX-5.** Textos cortos, en español y con verbos. Sin códigos ni términos técnicos.
- **UX-6.** Iconos de una sola librería. No se usan emojis como iconos.
- **UX-7.** Accesibilidad obligatoria: `label` en cada campo, `aria-label` en botones de solo icono, foco visible, contraste AA, `<dialog>` para modales, zonas táctiles de al menos 44 px y animaciones que respetan `prefers-reduced-motion`.
- **UX-8.** El color nunca es la única señal de un estado: ganador y siguiente combate llevan también texto o icono.

---

## 11. Pruebas y calidad

- **CAL-1.** Las pruebas de la API recorren HTTP con `httpx.ASGITransport` y una base PostgreSQL propia.
- **CAL-2.** `conftest.py` DEBE fijar el entorno antes de importar la aplicación, aplicar las migraciones y ofrecer *fixtures* de visitante, socio, administrador y segundo club. Las pruebas no dependen del orden.
- **CAL-3.** Cada recurso prueba, como mínimo: caso correcto, sin sesión (401), socio sin permiso (403), datos no válidos (422), no encontrado (404) y **aislamiento**: el administrador de otro club (403) y un elemento de otro club pedido desde el propio (404).
- **CAL-4.** Un arreglo incluye una prueba que falla sin él.
- **CAL-5.** `pytest.skip` no se usa para tapar una preparación que falla. Se usa `--strict-markers`.
- **CAL-6.** El frontal prueba sus funciones puras, el flujo de acceso y el de marcar un ganador.
- **CAL-7.** CI DEBE ejecutar en cada PR: formato y *lint*, tipos, pruebas de la API, migraciones desde cero, pruebas y compilación del frontal, y escáner de secretos. Sin CI en verde no se integra.
- **CAL-8.** Una prueba comprueba también que su preparación funcionó, y no acepta una lista vacía como éxito.
- **CAL-9.** El sorteo se prueba con todos los tamaños admitidos, no con ejemplos sueltos.
- **CAL-10.** El contrato con PiarApp se prueba en los dos lados con los mismos ejemplos de petición y respuesta.

---

## 12. Despliegue y forma de trabajo

- **DES-1.** Producción es `docker compose up -d --build` con tres servicios: base de datos, API y frontal. Es un proyecto de Compose propio: arrancarlo o pararlo no afecta a PiarApp.
- **DES-2.** Solo el frontal llega al proxy. La base de datos y la API no publican puertos.
- **DES-3.** Los servicios tienen `healthcheck`, y la API espera a que la base de datos esté sana.
- **DES-4.** El frontal se compila en varias etapas y la imagen falla si fallan sus pruebas.
- **DES-5.** Los archivos con *hash* se guardan un año en caché; `index.html`, nunca.
- **DES-6.** Datos y subidas van en volúmenes con nombre. Dominios y redes se configuran con variables.
- **DES-7.** La pila local usa otro nombre de proyecto y otros volúmenes, y los datos de ejemplo se niegan a cargarse fuera de `localhost`.
- **TRA-1.** Una rama por cambio (`feat/…`, `fix/…`) y PR hacia `main`, que siempre se puede desplegar.
- **TRA-2.** Commits convencionales que explican el porqué.
- **TRA-3.** El dominio se nombra en español y lo técnico en inglés cuando es lo habitual. Los identificadores usan solo ASCII.
- **TRA-4.** Los comentarios explican motivos y trampas, no lo que ya dice el código.
- **TRA-5.** La documentación se actualiza en el mismo PR que el cambio, y lo que deja de ser cierto se borra.
- **TRA-6.** El código que deja de usarse se elimina junto con sus pruebas, dependencias, variables y documentación.
- **TRA-8.** Los cambios que necesita PiarApp se hacen en su repositorio, con su constitución y su propio PR.

---

## 13. Gobierno

- **Prioridad:** esta constitución, después las especificaciones, después los planes, después las preferencias de quien programa o del agente.
- **Excepciones:** se anotan en la tabla con regla, motivo, responsable y fecha de revisión. Una excepción sin fecha no vale.
- **Cambios:** por PR propio, actualizando la versión. Mayor si se quita o invierte una regla, menor si se añade, parche si solo se aclara.
- **Revisión:** cada PR indica qué requisitos cumple y qué reglas toca. Quien revisa rechaza los incumplimientos sin excepción registrada.

| Regla | Motivo | Responsable | Revisar el |
|---|---|---|---|
| — | — | — | — |

---

## Anexo A. Qué cambia respecto a la constitución de PiarApp

| Tema | PiarApp | Aquí | Motivo |
|---|---|---|---|
| Organizaciones (`ORG-*`) | La pertenencia y los clubes son tablas propias | Llegan de PiarApp; aquí solo hay copia del nombre y el logo | Un solo sitio donde se dan permisos |
| Lectura | Solo miembros | Pública | El público llega con un QR, sin cuenta |
| Cuentas (`SEG-4`, `5`, `7`, `8`, `10`, `11`, `12`, `14`) | JWT, bcrypt, registro, invitaciones | Se sustituye por `AUT-*` y `SEG-6` | La identidad es de PiarApp |
| Sesión | Tokens en `localStorage` | Cookie `HttpOnly` y sesión revocable | Es lo que PiarApp recomienda y no puede adoptar todavía |
| SQLite (`DAT-6`) | Admitido en desarrollo | Prohibido | Bloqueos e índices parciales del cuadro |
| PWA (`WEB-13`) | Sí | No | El directo necesita red, y nadie ha pedido instalarla |
| Módulos (`OPC-*`) | Google, correo, tareas, IA, invitados | Ninguno | Sin uso aquí |
| Especificaciones | `docs/` | `specs/` y reglas `SDD-*` | Forma de trabajo pedida para este proyecto |

## Anexo B. Orden de construcción

No se pasa a un punto sin que el anterior funcione y tenga pruebas.

1. Esqueleto: estructura, configuración, `health`, base de datos con migración inicial, Compose local y CI en verde.
2. `001` Acceso con PiarApp: primero el cambio en PiarApp, después el lado de esta aplicación.
3. `002` Robots, de extremo a extremo. Sirve de modelo a los demás.
4. `003` Torneos.
5. `004` Web pública y directo.
6. `006` Diseño como PiarApp.
7. `007` Liga en árbol.
8. `005` Migración, ensayo de restauración, cambio de dominio y retirada de lo anterior.
