# Especificaciones de Robots Cerdos Voladores

> **Fecha:** 2026-12-29 · **Estado:** especificaciones aprobadas; planes de 000 a 002 aprobados, el de 003 pendiente de aprobar; 000, 001 y 002 construidas · **Reglas:** [CONSTITUTION.md](../CONSTITUTION.md)

## Qué se construye

La misma web de sorteos que hay hoy en `cerdosvoladores.pages.dev`, rehecha con la arquitectura de PiarApp y **con una zona para cada club**: API propia, base de datos propia y entrada con la cuenta de PiarApp. Se despliega como tres contenedores en el mismo VPS que PiarApp: PostgreSQL, API y frontal. La web actual sigue en su repositorio (`Zeta3D/robots-cerdos-voladores`), con Supabase y Cloudflare Pages, hasta que 005 la retire.

| N.º | Especificación | Qué resuelve | Depende de |
|---|---|---|---|
| 000 | Esqueleto · [plan](000-esqueleto/plan.md) · [tareas](000-esqueleto/tasks.md) | La base técnica, sin funciones visibles | — |
| 001 | [Acceso con PiarApp](001-acceso-piarapp/spec.md) · [petición a PiarApp](001-acceso-piarapp/contracts/peticion-piarapp.md) · [lado de Robots](001-acceso-piarapp/contracts/robots-auth.md) · [plan](001-acceso-piarapp/plan.md) · [tareas](001-acceso-piarapp/tasks.md) | Entrar con la cuenta de PiarApp y usar sus perfiles | 000 y un cambio en PiarApp |
| 002 | [Robots](002-robots/spec.md) · [plan](002-robots/plan.md) · [tareas](002-robots/tasks.md) | Fichas reutilizables con foto | 001 |
| 003 | [Torneos](003-torneos/spec.md) · [plan](003-torneos/plan.md) · [tareas](003-torneos/tasks.md) | Sortear, dirigir el cuadro, corregir, archivar | 002 |
| 004 | [Web pública](004-web-publica/spec.md) | Ver el torneo en directo, robots e histórico | 003 |
| 005 | [Migración](005-migracion/spec.md) | Traer los datos actuales y retirar lo anterior | 001 a 004 |

## Cómo seguimos

1. Se aprueba el [plan de 003](003-torneos/plan.md) y se construye. Incluye lo pendiente de 002: qué pasa con un robot que compite o ha competido.
2. Los planes de 004 y 005 se escriben al llegar a cada una, con lo aprendido en las anteriores (`SDD-2`).

## Decisiones tomadas (2026-12-29)

| N.º | Decisión | Afecta a |
|---|---|---|
| D-1 | Ver los torneos es público. Solo se entra para gestionar | 001, 004 |
| D-2 | PiarApp añade la pantalla «Continuar como…». Se le pide con [este documento](001-acceso-piarapp/contracts/peticion-piarapp.md) | 001 |
| D-3 | El `socio` ve lo mismo que el público. Gestionan los administradores del club y el superadministrador | 001 |
| D-4 | Cada club de PiarApp tiene su zona, `/clubes/1`, con sus robots, sus torneos y sus administradores | Todas |
| D-5 | Se publica en `robots.cerdosvoladores.org` | 001, 004, 005 |
| D-6 | Si PiarApp se cae, quien ya había entrado sigue hasta 4 horas | 001 |
| D-7 | «Liga» se mantiene, vacía | 004 |
| D-8 | Cerdos Voladores es el club 1. Allí van los robots y torneos actuales | 005 |
| D-9 | La portada muestra los clubes con robots o torneos. Si solo hay uno, su zona | 004 |
| D-10 | La aplicación nueva tiene repositorio propio. La web actual no se toca hasta la migración | 000, 005 |
| D-11 | Un club puede tener 500 robots como mucho | 002 |

## Decisiones pendientes

| N.º | Propuesta | Afecta a |
|---|---|---|
| D-12 | Corregir un combate anula todos los resultados posteriores de su camino a la final, también los de otros robots. [Ejemplo](003-torneos/plan.md#decisión-pendiente-qué-se-anula-al-corregir) | 003 |

## De la web actual a esta

| Hoy | Aquí |
|---|---|
| Entrar con usuario y contraseña, contraseña temporal, «Mi cuenta» | PiarApp (001) |
| Lista de administradores: crear, quitar, ascender, restablecer | PiarApp: miembros del club y su rol (001) |
| `superadmin` y `admin` | `administrador` de cada club. El superadministrador de PiarApp gestiona todos |
| Una sola lista de robots y de torneos | Una por club |
| Robots con foto: añadir, renombrar, borrar | 002 |
| Foto subida desde el torneo | Se cambia en la ficha del robot, y el torneo en directo la recoge (002) |
| Nuevo sorteo, cuadro, marcar y corregir ganador, archivar, borrar | 003 |
| Torneo actual, robots e histórico públicos | 004 |
| Cartel con QR (mejora 11, sin hacer) | 004, prioridad 3 |
| Liga (mejora 10, sin hacer) | Se mantiene el apartado, vacío (004). Su contenido tendrá su propia especificación |

### Fallos de hoy que las especificaciones corrigen

- **El progreso engaña:** cuenta solo los combates con los dos rivales ya conocidos. El torneo de Nochebuena, con 9 robots, muestra «4 de 6 (67 %)» cuando son 4 de 8 (50 %). → `RF-405`
- **Cambiar la foto de un robot altera los torneos pasados**, aunque la pantalla de borrado promete que se conservan. → `RF-207`
- **Un corte de red a mitad de un sorteo o de una corrección deja el cuadro a medias**, porque se guarda en varios pasos desde el navegador. → `RF-305`, `RF-313`
- **El sorteo no reparte las posiciones por igual**, por la forma de barajar. → `RF-303`
- **Un robot con apóstrofo en el nombre** rompe los botones de renombrar y borrar. → `RF-203`

## Notación

`HU` historia de usuario · `RF` requisito funcional · `CE` criterio de éxito. El primer dígito es la especificación: `RF-305` está en 003. `SSO` requisito para PiarApp. **P1** es imprescindible para publicar, **P2** importante y **P3** deseable.
