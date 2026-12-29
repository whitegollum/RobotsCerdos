# 001 · Acceso con PiarApp

> **Estado:** construida · **Fecha:** 2026-12-29 · **Aprobada:** 2026-12-29 · [plan](plan.md) · [tareas](tasks.md) · **Contratos:** [petición a PiarApp](contracts/peticion-piarapp.md) · [lado de Robots](contracts/robots-auth.md)

## Por qué

Los administradores de los sorteos ya tienen cuenta en PiarApp. Hoy usan aquí otra distinta, con contraseñas temporales que se pasan entre ellos. Con esta especificación hay una sola cuenta y un solo sitio donde dar y quitar permisos: PiarApp.

## Punto de partida

PiarApp (`app2.cerdosvoladores.org`) admite correo y contraseña, y Google. Guarda la sesión en el navegador, dentro de su propio dominio, así que otra web **no puede verla**. Tampoco tiene ninguna forma de prestar su acceso a otra aplicación: hay que añadirla.

| Opción | Cambia PiarApp | Google funciona | La contraseña pasa por aquí | |
|---|---|---|---|---|
| **A. Ir a PiarApp y volver con un código** | Sí, poco | Sí | No | **Elegida** |
| B. Pedir aquí el correo y la contraseña y reenviarlos | No | No | Sí | Descartada: acostumbra a escribir la contraseña en otra web, y deja fuera a quien entra con Google |
| C. Compartir la clave o la base de datos | No | Sí | No | Descartada: un fallo aquí comprometería PiarApp entera |

## Perfiles

Los de PiarApp, **club a club**: la zona `/clubes/4` se rige por el rol en el club 4 de PiarApp. Una persona puede administrar un club y ser socia o visitante en otro. La API de PiarApp reconoce dos roles por club, `administrador` y `socio`, además del superadministrador global; los demás que cita su documentación antigua (editor, moderador, tesorero…) ya no existen.

| Acción en la zona de un club | Visitante | `socio` del club | `administrador` del club y superadministrador |
|---|:-:|:-:|:-:|
| Ver torneo en directo, robots e histórico | ✔ | ✔ | ✔ |
| Ver su nombre y salir | — | ✔ | ✔ |
| Crear, editar y borrar robots | — | — | ✔ |
| Crear, dirigir, finalizar y borrar torneos | — | — | ✔ |

## Historias

### HU-1.1 · Entrar para gestionar (P1)

Como administrador de un club, quiero entrar con mi cuenta de PiarApp para dirigir sus torneos sin otra contraseña.

**Se prueba sola:** entrar con una cuenta de administrador y ver el panel de gestión.

1. **Dado** que no he entrado, **cuando** pulso «Entrar con PiarApp», **entonces** paso a PiarApp y, tras identificarme allí, vuelvo a la zona del club en la que estaba, con mi nombre en pantalla y la gestión disponible.
2. **Dado** que ya tengo la sesión abierta en PiarApp, **cuando** pulso «Entrar», **entonces** PiarApp no me pide la contraseña: solo confirmo «Continuar como Ana».
3. **Dado** que uso Google en PiarApp, **cuando** entro, **entonces** funciona igual.
4. **Dado** que abrí un enlace directo a una pantalla de gestión sin sesión, **cuando** termino de entrar, **entonces** vuelvo a esa pantalla y no al inicio.
5. **Dado** que administro varios clubes, **cuando** entro desde la portada, **entonces** elijo cuál quiero gestionar; si solo administro uno, voy directo.

### HU-1.2 · Entrar sin permiso de gestión (P1)

Como socio, quiero entender qué puedo hacer al entrar.

1. **Dado** que soy `socio`, **cuando** entro, **entonces** veo la web pública con mi nombre y sin opciones de gestión.
2. **Dado** que tengo cuenta en PiarApp, pero no pertenezco a este club o estoy desactivado en él, **cuando** entro, **entonces** veo su zona pública y un aviso: «No perteneces a este club. Para gestionarlo, pide a un administrador que te invite desde PiarApp».
3. **Dado** que soy `socio`, **cuando** abro la dirección de una pantalla de gestión, **entonces** se me dice que hace falta ser administrador, y la API rechaza cualquier cambio.
4. **Dado** que administro el club 1, **cuando** abro la gestión del club 4, **entonces** se me niega igual que a cualquiera.

### HU-1.3 · Que los permisos se retiren de verdad (P1)

Como responsable de un club, quiero que lo que cambie en PiarApp se aplique aquí sin hacer nada más.

1. **Dado** un administrador con la sesión abierta aquí, **cuando** en PiarApp pasa a `socio`, **entonces** deja de poder gestionar en 15 minutos como máximo.
2. **Dado** un usuario con la sesión abierta aquí, **cuando** se desactiva su cuenta en PiarApp, **entonces** su sesión se cierra en ese mismo plazo.

### HU-1.4 · Salir (P1)

1. **Dado** que he entrado, **cuando** pulso «Salir», **entonces** mi sesión aquí deja de valer, incluso si alguien copió la cookie.
2. **Dado** que he salido en un móvil prestado, **cuando** otra persona pulsa «Entrar», **entonces** PiarApp le enseña quién tiene la sesión abierta y le deja usar otra cuenta. Salir de aquí no cierra la sesión de PiarApp, y se avisa.

### HU-1.5 · Seguir si PiarApp falla (P2)

1. **Dado** que ya había entrado, **cuando** PiarApp deja de responder, **entonces** puedo seguir marcando ganadores hasta 4 horas después de la última comprobación correcta.
2. **Dado** que no había entrado, **cuando** PiarApp no responde, **entonces** veo «PiarApp no está disponible ahora mismo» con un botón para reintentar, y la web pública sigue funcionando.

## Casos límite

- Se cancela en PiarApp: se vuelve a la página de partida con el aviso «No has entrado».
- El código de vuelta está caducado, usado o manipulado: mensaje claro y botón para volver a empezar. Nunca se entra a medias.
- Se abren dos entradas a la vez en dos pestañas: cada una termina bien.
- La sesión caduca mientras se marca un ganador: el cambio no se aplica, se avisa y, tras entrar, se vuelve al cuadro.
- La persona cambia de nombre o de correo en PiarApp: sigue siendo la misma, y el nombre se actualiza en la siguiente comprobación.
- Una cuenta de PiarApp se borra y otra nueva usa el mismo correo: son personas distintas.
- Un club se borra en PiarApp: su zona deja de verse, pero sus datos no se eliminan.
- PiarApp devuelve un rol desconocido: se trata como «sin rol».

## Requisitos

- **RF-101.** La única forma de entrar DEBE ser «Entrar con PiarApp».
- **RF-102.** La aplicación NO DEBE pedir, recibir ni guardar contraseñas.
- **RF-103.** Al entrar se DEBE obtener de PiarApp el identificador, el nombre visible, si es superadministrador y el rol en cada club. No se pide ni se guarda el correo.
- **RF-104.** El superadministrador de PiarApp DEBE tener aquí los permisos de `administrador` en todos los clubes.
- **RF-105.** Tras entrar se DEBE volver a la pantalla de partida, solo si es de esta aplicación.
- **RF-106.** La sesión DEBE durar 7 días como máximo y poder cerrarse desde el servidor.
- **RF-107.** Los roles y el estado DEBEN comprobarse de nuevo en PiarApp cuando hayan pasado 15 minutos desde la última vez y haya actividad.
- **RF-108.** Si PiarApp no responde, la sesión abierta DEBE conservar sus últimos roles hasta 4 horas; después se tratará como caducada.
- **RF-109.** Toda operación de gestión DEBE rechazarse en el servidor a quien no administre el club al que pertenecen los datos, sea cual sea la pantalla.
- **RF-110.** Los enlaces «Gestionar administradores» y «Mi cuenta» DEBEN llevar a PiarApp.
- **RF-111.** El uso de los intentos de entrada DEBE estar limitado.
- **RF-112.** La web pública DEBE funcionar sin sesión y aunque PiarApp esté caído.
- **RF-113.** Cada club de PiarApp DEBE tener su zona en `/clubes/{id}`, con su mismo identificador, sin darla de alta aquí.
- **RF-114.** El nombre y el logo del club DEBEN venir de PiarApp, y actualizarse aquí en 15 minutos como máximo.
- **RF-115.** Un club que no existe en PiarApp DEBE dar «No encontramos este club».

## Datos

- **Sesión:** persona (`id` de PiarApp), nombre, si es superadministrador, rol en cada club, inicio, caducidad y última comprobación. No hay tabla de usuarios.
- **Club:** copia del `id`, el nombre y el logo de PiarApp.

## Criterios de éxito

- **CE-101.** Un administrador con la sesión abierta en PiarApp llega a la gestión en 2 pulsaciones y menos de 10 segundos.
- **CE-102.** Cero contraseñas guardadas o transmitidas por esta aplicación.
- **CE-103.** Un permiso retirado en PiarApp deja de valer aquí en 15 minutos o menos, con PiarApp en marcha.
- **CE-104.** Una prueba recorre todas las operaciones de la API como visitante, socio, administrador del club y administrador de otro club, y ninguna concede de más.

## Fuera de alcance

- Crear cuentas, invitar o cambiar roles desde aquí.
- Cerrar la sesión de PiarApp al salir de aquí.
- El acceso de invitados por QR de PiarApp: no da ningún permiso aquí.
- Que PiarApp sirva de acceso a cualquier otra web: el contrato cubre solo esta.

## Suposiciones

- Quienes hoy son administradores de los sorteos tienen, o tendrán antes del cambio, cuenta en PiarApp con rol `administrador` en su club. Eso les da también la administración del club en PiarApp: allí no hay un rol intermedio.
- Las dos aplicaciones se sirven por HTTPS.
