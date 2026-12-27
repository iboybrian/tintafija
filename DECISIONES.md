# Decisiones

Decisiones menores tomadas durante la construcción. Las marcadas con (tú) las aprobaste antes de empezar.

## Cuenta y estudio

- (tú) Registro abierto, con correo confirmado y Turnstile.
- (tú) Solo entra el dueño, con correo y contraseña. Un estudio por cuenta.
- Algunas direcciones están reservadas (`panel`, `entrar`, `cita` y otras) para que ningún estudio tape una página de la app.
- Un número de WhatsApp de 8 dígitos recibe el prefijo 502 si el estudio está en la zona horaria de Guatemala. En otros países se escribe con código.

## Datos y seguridad

- El público no tiene permiso sobre ninguna tabla ni función de la base de datos. Todo pasa por una Edge Function.
- El dueño lee sus citas, pero solo las cambia por funciones que validan el estado.
- Las llaves foráneas incluyen el estudio, así que nadie puede enlazar un tatuador o servicio ajeno.
- El traslape lo impide una restricción de exclusión de Postgres. Las citas canceladas, vencidas y "no llegó" no ocupan horario.
