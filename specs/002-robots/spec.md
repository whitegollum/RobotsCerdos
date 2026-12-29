# 002 · Robots

> **Estado:** construida, salvo RF-206, RF-207, RF-208, CE-202 y parte de RF-210, que llegan con los torneos ([003](../003-torneos/spec.md)) · **Fecha:** 2026-12-29 · **Aprobada:** 2026-12-29 · **Depende de:** 001 · [plan](plan.md) · [tareas](tasks.md)

## Por qué

Los mismos robots compiten en muchos torneos. Cada uno tiene una ficha con nombre y foto que se crea una vez y se reutiliza. Hoy hay 21, todos con foto.

Cada club tiene su propia lista. En este documento, «los robots» y «el torneo» son siempre los del club de la zona.

## Historias

### HU-2.1 · Mantener las fichas (P1)

Como administrador, quiero añadir, renombrar y borrar robots para tener la lista al día.

**Se prueba sola:** crear un robot y verlo en la lista pública.

1. **Dado** un nombre libre en el club, **cuando** añado el robot, **entonces** aparece en la lista, ordenada alfabéticamente.
2. **Dado** que existe «Babe01», **cuando** intento añadir «babe01 », **entonces** se me avisa de que ya existe.
3. **Dado** un robot que compite en el torneo en directo, **cuando** lo renombro, **entonces** el cuadro en directo muestra el nombre nuevo y los torneos finalizados conservan el antiguo.
4. **Dado** un robot que no está en el torneo en directo, **cuando** lo borro y confirmo, **entonces** desaparece de la lista y los torneos finalizados conservan su nombre y su foto.
5. **Dado** un robot que compite en el torneo en directo, **cuando** intento borrarlo, **entonces** se me explica que antes hay que finalizar el torneo.

### HU-2.2 · Poner una foto (P1)

Como administrador, quiero hacer la foto con el móvil y que se vea enseguida.

1. **Dado** un robot, **cuando** elijo o hago una foto, **entonces** se ve en su ficha y en el torneo en directo.
2. **Dado** que ya tenía foto, **cuando** la cambio, **entonces** los torneos finalizados conservan la anterior.
3. **Dado** un archivo que no es una imagen o es demasiado grande, **cuando** lo subo, **entonces** se rechaza diciendo por qué, y la foto anterior sigue.

### HU-2.3 · Ver los robots (P1)

Como visitante, quiero ver los robots con su foto. Se detalla en [004](../004-web-publica/spec.md).

## Casos límite

- Nombres con apóstrofos, comillas, `<`, tildes o emojis: se guardan y se ven tal cual.
- Foto de móvil girada: se ve derecha.
- Robot sin foto: se muestra una imagen de robot genérica.
- Dos clubes tienen un robot con el mismo nombre: son robots distintos, y cambiar uno no afecta al otro.
- Dos administradores añaden a la vez el mismo nombre: solo uno lo consigue; el otro recibe el aviso de que ya existe.
- Se corta la subida: la foto anterior no se pierde.

## Requisitos

- **RF-201.** Un administrador DEBE poder crear, renombrar y borrar los robots de su club. Los demás, no.
- **RF-202.** El nombre DEBE tener entre 1 y 60 caracteres, sin espacios sobrantes, y ser único en el club, sin distinguir mayúsculas.
- **RF-203.** Cualquier carácter del nombre DEBE mostrarse literalmente y no afectar al funcionamiento.
- **RF-204.** Se DEBEN admitir fotos JPEG, PNG y WebP de hasta 10 MB.
- **RF-205.** La foto DEBE guardarse reducida (1.024 píxeles de lado mayor), derecha y sin datos ocultos, como la ubicación.
- **RF-206.** Renombrar o cambiar la foto DEBE reflejarse en el torneo en directo.
- **RF-207.** Ningún cambio en un robot, ni su borrado, DEBE alterar un torneo finalizado.
- **RF-208.** NO DEBE poder borrarse un robot que compite en el torneo en directo.
- **RF-209.** Borrar DEBE pedir confirmación con el nombre del robot.
- **RF-210.** Las fotos que ya no usa ningún robot ni torneo DEBERÍAN eliminarse.
- **RF-211.** Todo robot DEBE pertenecer a un club, y no cambia de club.

## Datos

- **Robot:** club, nombre, foto (opcional), fecha de creación y de actualización.

## Criterios de éxito

- **CE-201.** Añadir un robot con foto desde el móvil lleva menos de 30 segundos.
- **CE-202.** Tras renombrar, cambiar la foto y borrar un robot, los torneos finalizados se ven exactamente igual.

## Fuera de alcance

- Compartir o copiar robots entre clubes.
- Dueño, equipo, categoría de peso o ficha técnica.
- Que un socio gestione su propio robot.
- Estadísticas por robot.
