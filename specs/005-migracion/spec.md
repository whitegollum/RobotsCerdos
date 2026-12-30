# 005 · Migración y retirada de la web anterior

> **Estado:** descartada el 2026-12-31 (D-16), sin construir. Se conserva como referencia · **Fecha:** 2026-12-29 · **Aprobada:** 2026-12-29 · **Depende de:** 001 a 004

## Por qué

La web actual tiene datos que se quieren conservar y direcciones que la gente ya usa. El cambio no puede perder lo uno ni romper lo otro.

## Qué hay hoy

Medido en la web pública el 2026-12-29:

| Dato | Cantidad |
|---|---|
| Robots | 21, todos con foto |
| Torneos | 2: «Torneo Especial Nochebuena» (en directo, 9 robots, 15 posiciones en el cuadro) y «Ranchito prueba» (archivado) |
| Dónde | Supabase (datos y fotos) y Cloudflare Pages (web) |

Todo es de un solo club. Se importa a su zona, `/clubes/{club}`; el número se indica al importar.

## Historias

### HU-5.1 · Conservar los datos (P1)

Como administrador, quiero encontrar en la web nueva los mismos robots, fotos y torneos.

**Se prueba sola:** ejecutar la importación en local y comparar los recuentos.

1. **Dado** los datos actuales, **cuando** se importan, **entonces** coinciden los números de robots, torneos, participantes, combates y ganadores.
2. **Dado** el torneo en directo a medias, **cuando** se importa, **entonces** sigue en directo, con los mismos ganadores y el mismo siguiente combate.
3. **Dado** que la importación ya se hizo, **cuando** se repite, **entonces** no duplica nada.

### HU-5.2 · Conservar las direcciones (P1)

1. **Dado** un QR o enlace antiguo, **cuando** se abre, **entonces** lleva a la página equivalente.

| Antes (`cerdosvoladores.pages.dev`) | Ahora |
|---|---|
| `/` y `/robots` | `/clubes/{club}` |
| `/admin` | `/clubes/{club}/gestion` |

### HU-5.3 · Retirar lo anterior sin riesgo (P1)

1. **Dado** que la web nueva está publicada, **cuando** alguien intenta gestionar en la anterior, **entonces** ya no puede: solo hay un sitio donde se marcan ganadores.
2. **Dado** que algo grave falla el primer día, **cuando** se decide volver atrás, **entonces** la web anterior puede reactivarse con sus datos de antes del cambio.

## Pasos del cambio

1. Cada administrador actual comprueba que entra en la web nueva y ve la gestión del club. Las cuentas antiguas no se importan: eran usuarios sin correo.
2. Se elige un momento sin torneo en curso, o entre combates.
3. Se cierra la escritura en la web anterior y se hace una copia completa.
4. Se importa y se comparan los recuentos.
5. Se activan las redirecciones.
6. A los 30 días sin incidencias, y con tu visto bueno, se eliminan el proyecto de Supabase y las cuentas antiguas.

## Casos límite

- Un participante no tiene ficha de robot, porque se borró: se importa con su nombre y su foto.
- Una foto no se puede descargar: la importación sigue, la enumera al final y termina como incompleta.
- Dos robots se diferencian solo en mayúsculas: la importación se detiene y los enumera. No decide por su cuenta.
- El club de destino ya tiene robots o torneos creados a mano: se detiene antes de tocar nada. Los de otros clubes no importan.
- El club de destino no existe en PiarApp: se detiene.

## Requisitos

- **RF-501.** La importación DEBE traer robots, fotos, torneos, participantes, combates y ganadores, con sus fechas de creación.
- **RF-502.** Los estados `live` y `finished` DEBEN pasar a «en directo» y «finalizado». Si aparece un `draft`, se enumera y no se importa.
- **RF-503.** La importación DEBE solo leer del sistema anterior.
- **RF-504.** Los datos DEBEN guardarse todos o ninguno, y poder repetirse sin duplicados.
- **RF-505.** Al terminar DEBE mostrar un resumen con los recuentos de origen y destino, y las diferencias.
- **RF-506.** Las fotos DEBEN copiarse y pasar las mismas comprobaciones que una subida normal; ninguna puede quedar enlazada a Supabase.
- **RF-507.** NO DEBEN importarse cuentas ni contraseñas.
- **RF-508.** Las direcciones antiguas DEBEN redirigir mientras exista el dominio anterior.
- **RF-509.** Al terminar, el repositorio de la web anterior (`Zeta3D/robots-cerdos-voladores`) DEBE quedar archivado, en solo lectura.
- **RF-510.** El club de destino DEBE indicarse de forma expresa, sin valor por defecto, y mostrarse su nombre para confirmarlo antes de escribir.

## Criterios de éxito

- **CE-501.** Recuentos idénticos en origen y destino, y ningún enlace a Supabase en la web nueva.
- **CE-502.** El cambio deja la gestión sin servicio menos de 30 minutos.
- **CE-503.** Una copia de la web nueva se ha restaurado con éxito antes de eliminar Supabase.

## Fuera de alcance

- Mantener las dos webs sincronizadas.
- Corregir datos históricos.

## Suposiciones

- El club de destino es el 1, Cerdos Voladores (D-8).
- Tienes acceso de administrador a Supabase y a Cloudflare Pages para cerrar la escritura, copiar y redirigir.
