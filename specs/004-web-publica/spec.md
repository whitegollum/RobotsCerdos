# 004 · Web pública y directo

> **Estado:** construida · **Fecha:** 2026-12-29 · **Aprobada:** 2026-12-29 · **Depende de:** 003 · **Cambios aprobados el 2026-12-30:** HU-4.1, HU-4.4, HU-4.7, RF-403, RF-406 y RF-414, por [006](../006-diseno/spec.md) y [007](../007-liga-arbol/spec.md). Hasta que se construyan, la web hace lo que dice el [plan de 004](plan.md)

## Por qué

El público escanea un QR en el pabellón y quiere saber dos cosas: quién combate ahora y quién va ganando. Sin cuenta, sin instalar nada y con mala cobertura.

## Pantallas

| Dirección | Contenido |
|---|---|
| `/` | Portada: los clubes con actividad. Si solo hay uno, lleva a su zona |
| `/clubes/{club}` | Torneo en directo del club: es la que va en el QR |
| `/clubes/{club}/robots` | Robots del club con su foto |
| `/clubes/{club}/liga` | El torneo en árbol (007) |
| `/clubes/{club}/historico` | Torneos finalizados del club |
| `/clubes/{club}/historico/{id}` | Cuadro de un torneo finalizado |
| `/clubes/{club}/gestion` | Panel de administradores del club (001 a 003) |
| `/gestion` | Elegir qué club gestionar; si solo es uno, va directo |

Un club tiene **actividad** cuando tiene al menos un robot o un torneo. Los que no, tienen zona igualmente, pero no salen en la portada: así no se publica la lista completa de clubes de PiarApp.

## Historias

### HU-4.1 · Seguir el torneo en directo (P1)

Como espectador, quiero ver el cuadro en el móvil y que se actualice solo.

**Se prueba sola:** abrir `/clubes/1` en un móvil sin sesión mientras otro dispositivo marca ganadores.

1. **Dado** un torneo en directo, **cuando** abro la web, **entonces** veo, por este orden, el siguiente combate con las fotos de los rivales, el progreso y los resultados. El cuadro completo está en «Liga» (D-14).
2. **Dado** que tengo la página abierta, **cuando** se marca un ganador, **entonces** lo veo sin recargar y sin que la pantalla salte de sitio.
3. **Dado** que se decide la final, **cuando** se actualiza, **entonces** veo al campeón destacado.
4. **Dado** que no hay torneo en directo, **cuando** abro la web, **entonces** se me dice y se me ofrece el último finalizado.
5. **Dado** un club sin actividad, **cuando** abro su zona, **entonces** veo su nombre y «Este club aún no ha publicado torneos».

### HU-4.2 · Consultar el histórico (P1)

1. **Dado** que hay torneos finalizados, **cuando** abro el histórico, **entonces** los veo del más reciente al más antiguo, con nombre, fecha y campeón, o «Sin campeón».
2. **Dado** un torneo del histórico, **cuando** lo abro, **entonces** veo su cuadro completo y puedo compartir su dirección.

### HU-4.3 · Ver los robots (P1)

1. **Dado** que hay robots, **cuando** abro la lista, **entonces** los veo con foto y nombre, por orden alfabético.

### HU-4.4 · Ver el cuadro en pantalla grande (P2)

1. **Dado** un ordenador o un proyector, **cuando** abro el torneo, **entonces** el cuadro aprovecha todo el ancho, con las rondas de arriba abajo (007).

### HU-4.5 · Imprimir el cartel con QR (P3)

Como administrador, quiero imprimir un cartel para el pabellón.

1. **Dado** que estoy en la gestión, **cuando** pulso «Cartel con QR», **entonces** obtengo una hoja A4 lista para imprimir, con el nombre y el logo del club, el QR de su zona y la dirección escrita.

### HU-4.6 · Encontrar mi club (P2)

1. **Dado** que hay varios clubes con actividad, **cuando** abro la portada, **entonces** los veo con su logo y su nombre, primero los que tienen un torneo en directo, señalados como tales.
2. **Dado** que estoy en la zona de un club, **cuando** navego por torneo, robots, liga e histórico, **entonces** no salgo de ella, y siempre veo de qué club es.

### HU-4.7 · Liga (P3)

1. **Dado** que abro «Liga», **entonces** veo el torneo del club en árbol (007).

## Casos límite

- Se pierde la conexión: se mantiene lo último que se vio con el aviso «Sin conexión, datos de las 18:42», y se recupera solo.
- La pestaña estuvo en segundo plano: al volver se actualiza al momento.
- El torneo en directo se finaliza con la página abierta: se sigue viendo como finalizado y no se queda en blanco.
- Nombres de robot muy largos: se cortan sin romper el cuadro, y el nombre completo sigue accesible.
- Un club que no existe o se borró en PiarApp: «No encontramos este club», con enlace a la portada.
- Un torneo pedido desde la zona de otro club: como si no existiera.
- Una dirección de torneo que no existe o se borró: «No encontramos este torneo», con enlace al histórico.
- PiarApp caído: no afecta a nada de lo público.

## Requisitos

- **RF-401.** Todas las pantallas públicas DEBEN verse sin sesión.
- **RF-402.** El torneo en directo DEBE actualizarse solo, en 5 segundos como máximo, con la página visible.
- **RF-403.** La actualización NO DEBE mover la posición de lectura ni recargar la página, con las dos salvedades de `RF-713`.
- **RF-404.** El siguiente combate DEBE verse sin desplazarse en un móvil de 375 × 667.
- **RF-405.** El progreso DEBE contar los combates disputados sobre el total real (*N − 1*), sin los pases de ronda.
- **RF-406.** En móvil, el cuadro DEBE leerse en vertical, sin desplazamiento horizontal, salvo en «De cerca» (`RF-702`).
- **RF-407.** Si los datos no están al día, DEBE decirse, con la hora de los últimos.
- **RF-408.** Las respuestas públicas NO DEBEN incluir datos de quien gestiona.
- **RF-409.** Las direcciones de la web anterior DEBEN redirigir a su equivalente (ver [005](../005-migracion/spec.md)).
- **RF-410.** «Entrar» DEBE estar visible sin competir con el contenido.
- **RF-411.** El QR del cartel DEBE generarse en la propia aplicación, sin servicios externos.
- **RF-412.** Cada zona DEBE mostrar solo datos de su club.
- **RF-413.** La portada DEBE mostrar solo los clubes con actividad.
- **RF-414.** El apartado «Liga» DEBE existir en la zona pública. Su contenido lo fija 007.

## Criterios de éxito

- **CE-401.** Con una conexión 4G lenta, el siguiente combate se ve en menos de 3 segundos.
- **CE-402.** 200 personas mirando a la vez, sumando todos los clubes, no retrasan a quien marca ganadores: su respuesta sigue por debajo de 1 segundo.
- **CE-403.** Las pantallas públicas cumplen WCAG 2.1 AA.

## Fuera de alcance

- El contenido de la liga: jornadas, puntos y clasificación.
- Colores distintos para cada club.
- Vídeo en directo, comentarios, votaciones o avisos al móvil.
- Aplicación instalable.
- Otros idiomas.

## Suposiciones

- 200 espectadores a la vez es una estimación, no una medida. Si esperas más, dilo y se ajusta `CE-402`.
