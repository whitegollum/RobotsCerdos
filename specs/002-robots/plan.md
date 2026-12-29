# 002 · Plan de los robots

> **Estado:** aprobado · **Aprobado:** 2026-12-29 · **Especificación:** [spec.md](spec.md) · **Tareas:** [tasks.md](tasks.md)

## Enfoque

Primer recurso completo, de la base de datos a la pantalla: sirve de modelo a los torneos. La única dependencia nueva es Pillow, para las fotos.

### Qué se cierra en 003

Sin torneos no se puede construir ni probar lo que habla de ellos. Queda anotado aquí, y 003 no se da por construida sin ello:

| Requisito | Qué añade 003 |
|---|---|
| RF-206 | El torneo en directo lee el nombre y la foto de la ficha |
| RF-207, CE-202 | Al finalizar, cada participante guarda su nombre y el archivo de su foto |
| RF-208 | `borrar` rechaza con 400 un robot del torneo en directo |
| RF-210 | Antes de eliminar un archivo, se mira también si lo usa un torneo |

## Datos

Migración `0003_robots`:

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero, clave primaria | |
| `club_id` | entero, obligatorio | Apunta a `clubes`. No se puede cambiar (RF-211) |
| `nombre` | texto, obligatorio | Entre 1 y 60 caracteres, también en la base de datos |
| `nombre_clave` | texto, obligatorio | El nombre sin distinguir mayúsculas. No sale en la API |
| `foto` | texto, opcional | Solo el nombre del archivo |
| `fecha_creacion`, `fecha_actualizacion` | instante con zona | |

`UNIQUE (club_id, nombre_clave)` impide los repetidos aunque dos personas guarden a la vez, y sirve de índice por club (`ORG-2`).

**Por qué `nombre_clave` y no `lower(nombre)`:** el resultado de `lower` con tildes depende de cómo se instaló cada PostgreSQL. Python (`casefold`) da siempre el mismo.

## API

| Operación | Acceso | Respuesta |
|---|---|---|
| `GET /api/clubes/{club_id}/robots` | Público | Lista de `RobotResponse`: `id`, `nombre`, `foto_url` |
| `POST /api/clubes/{club_id}/robots` | Administrador | 201 `RobotResponse` · 409 si el nombre existe |
| `PATCH /api/clubes/{club_id}/robots/{id}` | Administrador | `RobotResponse` · 409 si el nombre existe |
| `PUT /api/clubes/{club_id}/robots/{id}/foto` | Administrador | `RobotResponse` · 400 si la foto no vale |
| `DELETE /api/clubes/{club_id}/robots/{id}` | Administrador | 204 |
| `GET /uploads/robots/{archivo}` | Público | La foto |

`foto_url` es una ruta relativa (`API-11`) o `null`. Un robot de otro club es un 404 (`ORG-4`).

## Diseño

### Nombres

`utils/nombres.py`, funciones puras que 003 también usará para los torneos:

- Se quitan los espacios de los extremos y se reducen a uno los seguidos. Las tildes se unifican (NFC), porque «á» se puede escribir de dos maneras que se ven igual.
- Se rechazan los caracteres de control y los nombres sin nada visible. PostgreSQL no admite el carácter nulo: sin esta comprobación sería un error 500.
- Los 60 caracteres se cuentan después de limpiar. Un emoji compuesto cuenta por varios.

### Lista

- La API devuelve la lista entera, sin páginas: hoy son 21 robots. La ordena el frontal con las reglas del español (`Intl.Collator`): «Álvaro» va con la A y «Babe2» antes que «Babe10». El PostgreSQL de la imagen Alpine ordena las tildes al final.
- **Límite de 500 robots por club** (`API-9`), comprobado al crear. Así la lista nunca se corta en silencio. Es la decisión D-11.

### Recibir la foto

- La foto viaja sola, como cuerpo de la petición, sin formulario: así no hace falta la dependencia `python-multipart`.
- El orden es: permisos, que el robot exista, leer la foto. Se deja de leer al pasar de 10 MB. Quien no tiene permiso no llega a que se lea su archivo.
- nginx admite 11 MB solo en esa ruta, y 30 subidas por minuto y dirección (`SEG-9`). Sus rechazos se devuelven en JSON, para que la pantalla los explique.
- El frontal comprueba tamaño y tipo antes de enviar, y espera 60 segundos en lugar de 15.

### Tratar la foto

`services/foto_service.py`, el único archivo que usa Pillow (`SEG-13`):

1. Se abre admitiendo solo JPEG, PNG y WebP, según el contenido y no según lo que diga el navegador. Muchos móviles guardan JPEG con una segunda imagen dentro, que Pillow llama `MPO`: también se admite.
2. Se rechazan las de más de 70 millones de píxeles, para que un archivo pequeño no agote la memoria.
3. Se endereza, se convierten los colores a sRGB, se reduce a 1.024 píxeles de lado mayor sin ampliar, y se guarda como WebP sin metadatos. Una animación se queda en su primera imagen.
4. Se trata una foto cada vez, también para limitar la memoria.

Comprobado con Pillow 13.0.0 en un PC: una foto JPEG de 48 MP tarda 0,3 s y una PNG, 1,1 s; quedan en unos 250 KB. Una foto cortada a la mitad se rechaza.

### Guardar y borrar archivos

Van en el volumen `fotos`, con nombre aleatorio (`{32 hexadecimales}.webp`). Al cambiar una foto:

```
guardar el archivo nuevo ──► bloquear la ficha, cambiar «foto», commit ──► borrar el archivo anterior
        │ falla                          │ falla
        ▼                                ▼
  nada cambia                  borrar el archivo nuevo
```

- La foto anterior nunca se pierde por un fallo a mitad. Lo peor que puede quedar es un archivo sin dueño, si el servidor se apaga justo entre dos pasos: ocupa poco y no se ve.
- El archivo nunca se sobrescribe, así que el navegador lo guarda un año en caché y una foto nueva se ve al momento.
- La API solo sirve archivos cuyo nombre tiene la forma exacta. nginx añade `nosniff` y `Content-Security-Policy: sandbox`, como las demás cabeceras de seguridad.
- Al arrancar se comprueba que se puede escribir en la carpeta. Si no, la API no arranca.

### Frontal

| Ruta | Pantalla |
|---|---|
| `/clubes/:clubId/robots` | Pública: foto y nombre. Versión sencilla; 004 la termina |
| `/clubes/:clubId/gestion` | Deja de estar vacía: acceso a «Robots». 003 añade los torneos |
| `/clubes/:clubId/gestion/robots` | Añadir, renombrar, cambiar foto y borrar |

- **Añadir:** nombre y foto opcional en el mismo formulario. Son dos llamadas. Si falla la segunda, se dice «Robot añadido, pero sin foto» y se puede reintentar.
- El campo de foto deja elegir entre cámara y galería.
- **Borrar:** confirmación con el nombre del robot (RF-209).
- Sin foto se ve el icono de un robot, igual para todos.
- Piezas nuevas que usarán las demás entregas: `Dialogo` sobre `<dialog>`, avisos de resultado (`WEB-7`) y `api.subir`.
- La vista previa necesita añadir `blob:` a las imágenes que permite la política de contenido de nginx.

### Despliegue y copias

- Volumen `robots_fotos`, montado en la API. La carpeta se crea en la imagen con el usuario sin privilegios.
- `deploy.sh` guarda también las fotos, junto a la copia de la base de datos y con la misma fecha, y conserva las 10 últimas. `docs/despliegue.md` explica cómo recuperar las dos.
- Las copias diarias (`DAT-13`) siguen pendientes. Se necesitan antes de 005.

## Configuración nueva

| Variable | Uso |
|---|---|
| `CARPETA_FOTOS` | Dónde se guardan. En Docker la fija Compose; en local, `uploads/` |

En el servidor no hay que tocar el `.env`.

## Cobertura de requisitos

| Requisito | Dónde se cumple | Cómo se prueba |
|---|---|---|
| RF-201 | `requiere_admin` | Matriz de perfiles en las cuatro operaciones |
| RF-202 | `utils/nombres.py` y `UNIQUE` | Tabla de nombres; dos altas simultáneas reales: una 201 y otra 409 |
| RF-203 | React y parámetros de SQL | `D'Artagnan <3`, comillas, tildes y emojis, en la API y en pantalla |
| RF-204 | `foto_service`, nginx | JPEG, MPO, PNG y WebP; SVG, HTML, GIF, cortada, vacía, de más de 10 MB y de demasiados píxeles |
| RF-205 | `foto_service` | Las ocho orientaciones; ni ubicación ni otros metadatos en el archivo guardado |
| RF-209 | Frontal | Vitest: sin confirmar no se llama a la API |
| RF-210 | `robot_service` | La carpeta queda solo con las fotos en uso tras cambiar, borrar y fallar |
| RF-211 | Ruta y esquema | Aislamiento: administrador de otro club (403) y robot ajeno pedido desde el propio (404) |
| RF-206, RF-207, RF-208, CE-202 | 003 | Ver «Qué se cierra en 003» |
| CE-201 | — | Cronómetro, con un móvil real en producción |

## Comprobación contra la constitución

| Reglas | Cómo se cumplen |
|---|---|
| `ORG-2` a `ORG-4`, `ORG-9` | `club_id` en la ruta y en cada consulta. Las dos lecturas entran en la lista de públicas |
| `DAT-8`, `DAT-10` | Restricciones y fechas de la tabla |
| `ARQ-4`, `ARQ-7` | Cada operación es una transacción. Solo es `async` la lectura del cuerpo, que no usa la base de datos |
| `SEG-9`, `SEG-13`, `SEG-17` | nginx, `foto_service` y el *middleware* de origen que ya existe |
| `CFG-8` | Borrar un robot anota quién, en qué club y cuál |
| `DES-6` | Volumen con nombre |

**Excepciones:** ninguna.

## Riesgos

- **Red mala en el pabellón.** Una foto de 5 MB necesita unos 40 segundos con 1 Mb/s de subida. Si en la práctica cuesta, se puede reducir en el móvil antes de enviarla.
- **Fotos en formato HEIC.** El iPhone suele convertirlas al elegirlas en la web. Si llega una, se rechaza diciendo qué formatos valen.
- **Fotos de 108 o 200 MP.** Algunos móviles las ofrecen, aunque no es su ajuste habitual. Se rechazan con una explicación. Las de 50 y 64 MP sí caben.

## Fuera de este plan

- Quitar una foto sin poner otra: la especificación solo habla de cambiarla.
- Miniaturas. Se decidirá en 004, midiendo la pantalla pública.
