# 003 · Torneos

> **Estado:** aprobada · **Fecha:** 2026-12-29 · **Aprobada:** 2026-12-29 · **Depende de:** 001, 002 · [plan](plan.md) · [tareas](tasks.md) · **Pendiente de aprobar:** el texto nuevo de RF-311 (D-12)

## Por qué

Es el centro de la aplicación: elegir robots, sortear los combates, ir marcando ganadores y acabar con un campeón. Lo hace una persona con el móvil en la mano, con público delante y sin tiempo para arreglar errores.

## Reglas del torneo

**Estados.** Un torneo nace sorteado y `en directo`, y termina `finalizado`. Solo puede haber uno en directo **por club**; varios clubes pueden tener el suyo a la vez.

**Cuadro.** Eliminación directa: quien pierde queda fuera.

1. Con *N* robots, el cuadro tiene el tamaño *T* de la potencia de 2 igual o inmediatamente superior (9 robots → 16).
2. Faltan *T − N* rivales. Otros tantos robots, elegidos al azar, **pasan de ronda** sin combatir en la primera.
3. Nunca hay un combate vacío, y solo se pasa sin combatir en la primera ronda.
4. El ganador del combate *p* de una ronda va al combate *⌊p/2⌋* de la siguiente: arriba si *p* es par, abajo si es impar.
5. Se disputan siempre *N − 1* combates.

| Robots | Cuadro | Pasan de ronda | Combates en la 1.ª ronda | Combates en total |
|---|---|---|---|---|
| 3 | 4 | 1 | 1 | 2 |
| 8 | 8 | 0 | 4 | 7 |
| 9 | 16 | 7 | 1 | 8 |
| 64 | 64 | 0 | 32 | 63 |

**Nombres de las rondas**, desde el final: Final, Semifinales, Cuartos, Octavos, Dieciseisavos y Treintaidosavos.

**Siguiente combate.** El primero, por ronda y posición, con los dos rivales conocidos y sin ganador.

## Historias

### HU-3.1 · Crear y sortear (P1)

Como administrador de un club, quiero elegir sus robots y sortear en un paso.

**Se prueba sola:** crear un torneo con 9 robots y ver el cuadro completo.

1. **Dado** que marco 7 robots de la lista y escribo 2 nuevos, **cuando** pulso «Crear torneo y sortear», **entonces** los nuevos quedan guardados como fichas y veo el cuadro con 9 robots.
2. **Dado** que voy marcando y escribiendo, **cuando** cambia la selección, **entonces** veo cuántos robots hay y de dónde salen.
3. **Dado** que hay menos de 3 robots o más de 64, **cuando** intento sortear, **entonces** se me dice el límite y no se crea nada.
4. **Dado** que mi club ya tiene un torneo en directo, **cuando** creo otro, **entonces** se me avisa por su nombre de que se finalizará, y solo sigue si lo confirmo.
5. **Dado** que ya hubo un torneo con ese nombre, **cuando** creo otro igual, **entonces** se me propone «Nombre (2)» y puedo cambiarlo.

### HU-3.2 · Marcar ganadores (P1)

Como administrador, quiero pulsar el nombre del ganador y que avance solo.

1. **Dado** el siguiente combate, resaltado, **cuando** pulso un robot, **entonces** queda como ganador, pasa a la ronda siguiente y se resalta el combate que toca.
2. **Dado** un combate con un rival por decidir, **cuando** lo miro, **entonces** no se puede marcar ganador.
3. **Dado** que quiero adelantar otro combate, **cuando** marco su ganador y sus dos rivales se conocen, **entonces** se admite aunque no sea el siguiente.
4. **Dado** que se marca la final, **cuando** queda guardada, **entonces** se anuncia al campeón.

### HU-3.3 · Corregir un error (P1)

1. **Dado** un combate decidido cuyo ganador aún no ha vuelto a combatir, **cuando** marco al otro, **entonces** el cambio se aplica directamente.
2. **Dado** que el ganador erróneo ya decidió combates posteriores, **cuando** marco al otro, **entonces** se me enumeran los resultados que se perderán y solo se aplica si confirmo.
3. **Dado** que confirmo, **cuando** se aplica, **entonces** esos combates vuelven a estar pendientes, y el resto del cuadro no cambia.

### HU-3.4 · Finalizar (P1)

1. **Dado** un torneo con campeón, **cuando** lo finalizo, **entonces** pasa al histórico y la gestión me lleva a «Nuevo torneo».
2. **Dado** un torneo sin acabar, **cuando** lo finalizo, **entonces** la confirmación me avisa de que quedan combates y de que no habrá campeón.

### HU-3.5 · Empezar donde toca (P2)

1. **Dado** que hay un combate por disputar, **cuando** entro en la gestión, **entonces** se abre el cuadro.
2. **Dado** que hay campeón pero no se ha finalizado, **cuando** entro, **entonces** se abre el cuadro con «Finalizar» como acción principal.
3. **Dado** que no hay torneo en directo, **cuando** entro, **entonces** se abre «Nuevo torneo».

### HU-3.6 · Borrar un torneo antiguo (P2)

1. **Dado** un torneo finalizado, **cuando** lo borro y confirmo, **entonces** desaparece con su cuadro; las fichas de los robots se conservan.
2. **Dado** el torneo en directo, **cuando** lo miro, **entonces** no se ofrece borrarlo: antes hay que finalizarlo.

## Casos límite

- Un robot nuevo se llama como uno existente, o se escribe dos veces: cuenta una sola vez y se usa la ficha que ya hay.
- Dos administradores marcan el mismo combate a la vez: el segundo recibe «El cuadro ha cambiado» y ve el actual.
- Doble pulsación sobre el ganador: no tiene efecto adicional.
- Se corta la red al sortear o corregir: o se guardó todo o nada, y la pantalla muestra lo que hay de verdad.
- Se pulsa «Crear» dos veces: se crea un solo torneo.
- Dos clubes celebran torneo a la vez: ninguno nota al otro.
- Se finaliza el torneo mientras otro marca un ganador: se le avisa de que ya terminó.

## Requisitos

**Crear**
- **RF-301.** Un administrador DEBE poder crear un torneo en su club con entre 3 y 64 robots distintos de ese club, de la lista, nuevos o ambos.
- **RF-302.** El nombre DEBE tener entre 1 y 80 caracteres y no repetirse en el club, sin distinguir mayúsculas. Si se deja vacío, se usa «Torneo» y el nombre del club, numerado si hace falta.
- **RF-303.** El sorteo DEBE hacerse en el servidor y dar a cada robot la misma probabilidad de ocupar cualquier posición y de pasar de ronda.
- **RF-304.** El cuadro DEBE cumplir las reglas 1 a 5.
- **RF-305.** Finalizar el torneo anterior, crear las fichas nuevas y crear el torneo con su cuadro DEBE hacerse como una sola operación.
- **RF-306.** NO DEBE haber nunca dos torneos en directo en el mismo club.
- **RF-307.** Finalizar el torneo en directo para crear otro DEBE requerir confirmación expresa, comprobada también en el servidor.

**Dirigir**
- **RF-308.** Solo DEBE poder marcarse ganador a uno de los dos rivales de un combate completo del torneo en directo.
- **RF-309.** El ganador DEBE avanzar según la regla 4.
- **RF-310.** El siguiente combate DEBE calcularse en el servidor y resaltarse con texto, no solo con color.
- **RF-311.** Corregir un ganador DEBE anular los resultados posteriores del camino que va de ese combate a la final, y ningún otro.
- **RF-312.** Si la corrección anula otros resultados, DEBE enumerarlos antes y exigir confirmación, comprobada también en el servidor.
- **RF-313.** Marcar o corregir DEBE ser una sola operación, y rechazarse si el cuadro ha cambiado desde que se cargó la pantalla.
- **RF-314.** Un robot que pasa de ronda DEBE distinguirse claramente de uno que ganó un combate.

**Cerrar**
- **RF-315.** Finalizar DEBE ser posible con o sin campeón, con confirmación, y no se puede deshacer.
- **RF-316.** Un torneo finalizado NO DEBE poder modificarse, solo borrarse.
- **RF-317.** Un torneo finalizado DEBE conservar los nombres y las fotos que tenía al cerrarse.
- **RF-318.** Solo DEBE poder borrarse un torneo finalizado, confirmando con su nombre.
- **RF-319.** Ninguna operación sobre un torneo DEBE poder leer o cambiar datos de otro club desde la zona del propio.

## Datos

- **Torneo:** club, nombre, estado, fecha de creación, de actualización y de finalización.
- **Participante:** torneo, robot (si aún existe), nombre y foto en ese torneo.
- **Combate:** torneo, ronda, posición, dos rivales y ganador, todos ellos participantes de ese torneo.

## Criterios de éxito

- **CE-301.** Crear un torneo de 16 robots ya fichados lleva menos de 1 minuto desde el móvil.
- **CE-302.** Marcar un ganador es una sola pulsación, y se ve aplicado en menos de 1 segundo.
- **CE-303.** Para todos los tamaños de 3 a 64 se cumplen las reglas 1 a 5 y se llega a un único campeón tras *N − 1* combates.
- **CE-304.** En 10.000 sorteos simulados de 9 robots, cada uno pasa de ronda en el 77,8 % de ellos, con 2 puntos de margen.
- **CE-305.** Interrumpir cualquier operación a mitad no deja nunca un cuadro incoherente.

## Fuera de alcance

- Liga, puntos y jornadas: tendrán su propia especificación.
- Torneos entre robots de varios clubes.
- Cabezas de serie, repesca, grupos, combate por el tercer puesto o todos contra todos.
- Editar el cuadro a mano, repetir el sorteo de un torneo o sustituir un robot. Para rehacerlo, se crea otro.
- Dejar otra vez pendiente un combate ya marcado sin elegir al otro robot.
- Reabrir un torneo finalizado.
- Cronómetro, puntuación de jueces o motivo de la victoria.
