# Decisiones

Decisiones menores tomadas durante la construcción. Las marcadas con (tú) las aprobaste antes de empezar.

## Cuenta y estudio

- (tú) Registro abierto, con correo confirmado y Turnstile.
- (tú) Solo entra el dueño, con correo y contraseña. Un estudio por cuenta.
- Algunas direcciones están reservadas (`panel`, `entrar`, `cita` y otras) para que ningún estudio tape una página de la app.
- Un número de WhatsApp de 8 dígitos recibe el prefijo 502 si el estudio está en la zona horaria de Guatemala. En otros países se escribe con código.
- La contraseña se elige al crear el estudio, no al registrarse. Antes de confirmar el correo, cualquiera pudo registrarlo con otra contraseña, así que la base la borra al confirmar.
- Los enlaces de confirmar y de recuperar solo abren sesión en el navegador que los pidió. Quien confirma en otro navegador elige su contraseña con “Olvidé mi contraseña”.

## Datos y seguridad

- El público no tiene permiso sobre ninguna tabla ni función de la base de datos. Todo pasa por una Edge Function.
- El dueño lee sus citas, pero solo las cambia por funciones que validan el estado.
- Las llaves foráneas incluyen el estudio, así que nadie puede enlazar un tatuador o servicio ajeno.
- El traslape lo impide una restricción de exclusión de Postgres. Las citas canceladas, vencidas y "no llegó" no ocupan horario.

## Panel

- Cada tatuador tiene un solo rango de horas por día. Para una pausa de almuerzo, crea una cita manual en ese rato.
- Todos los tatuadores ofrecen todos los servicios.
- (tú) La duración es fija por servicio y el dueño la ajusta en cada cita.
- Tatuadores y servicios no se borran: se marcan inactivos, para no perder el historial.
- Una cita manual queda confirmada, salvo que el dueño marque "Pedir anticipo".
- El dueño puede marcar el anticipo como recibido sin comprobante en la app, porque algunos clientes lo mandan por WhatsApp.
- Rechazar un comprobante devuelve la cita a "pendiente", con el motivo y un nuevo plazo.
- El plazo nunca pasa de la hora de inicio de la cita.
- La inasistencia se calcula sobre los últimos 90 días: "no llegó" entre "llegó" más "no llegó".
- "Anticipos aprobados" suma los de las citas de la semana que se está viendo, aunque alguna se haya cancelado después.

## Reservas públicas

- Horarios cada 30 minutos, con 3 horas de anticipación mínima y hasta 60 días adelante.
- Máximo 2 reservas pendientes por persona (mismo WhatsApp o correo) en cada estudio, para que nadie acapare la agenda.
- Límites por IP: 10 reservas por hora y 120 lecturas por minuto. En redes móviles varias personas comparten IP, por eso no son más bajos.
- (tú) El cliente sube hasta 4 fotos de referencia. JPG, PNG o WebP de hasta 8 MB cada una. El servidor revisa los primeros bytes, no el nombre del archivo.
- El celular achica las fotos a 1800 px antes de subirlas. Así pesan menos y pierden los datos de ubicación.
- Se guarda una copia de la política de anticipo que aceptó cada cliente, por si el dueño la cambia después.

## Anticipos, correos y recordatorios

- (tú) Cada estudio agrega sus métodos de pago: cuenta para copiar, titular, detalle o link. El cliente los ve apenas reserva, paga por su cuenta y sube el comprobante en la misma página. Primero se aparta el horario y después se paga, para que nadie pague un horario que ya se ocupó.
- El cliente puede reemplazar su comprobante mientras está en revisión. Máximo 10 por cita. También acepta PDF.
- Los correos pasan por una cola y salen cada minuto. Si uno falla, se reintenta con esperas cada vez más largas, hasta 9 veces en unas 17 horas.
- Un recordatorio no se manda si la cita se confirmó dentro de esa ventana. Por ejemplo, confirmar a 30 horas no dispara el de 48.
- Se agregaron dos correos que no pediste: cuando el dueño cancela y cuando cambia el horario. Sin ellos el cliente llegaría a una cita que ya no existe.
- No hay correo cuando el horario se libera por falta de anticipo. El link privado sí lo muestra.
- (tú) Fotos y comprobantes se borran 90 días después de la fecha de la cita. La cita se conserva.

## Diseño, landing y demo

- (tú) Negro, dorado y grises claros, tomados de los colores de la plantilla Tattoo Nation Kenya. No se copió su código, sus fotos ni sus dibujos.
- (tú) Las pantallas del cliente siguen el orden de una app de reservas de salón: tarjetas, fichas y barra fija abajo. La plantilla elegida, Salon & Spa Booking, cuesta $24 y no se compró: las pantallas son propias.
- (tú) El panel usa el estilo de shadcn/ui en botones, tarjetas, etiquetas y campos, escrito con las clases de `src/index.css`, sin instalar sus componentes.
- El formulario de la reserva aparece al elegir la hora, para que el inicio sea corto.
- El dorado no se lee como texto sobre blanco. Los enlaces usan un bronce oscuro.
- En toda la app, línea punteada es "pendiente" y relleno es "confirmada".
- Las imágenes de `public/capturas` son del estudio de ejemplo. Si cambian esas pantallas, hay que tomarlas de nuevo.
- Los correos usan el mismo mandala: punteado si la cita está pendiente, relleno si está confirmada. Son imágenes PNG en `public/`, porque Gmail no muestra SVG. Si cambia `Mandala.tsx`, hay que generarlas de nuevo.
- (tú) El estudio sube su logo y sale en los correos a sus clientes. El archivo es público, porque un correo no puede abrir archivos privados. El navegador lo convierte a PNG de 440 x 220 y, si es oscuro y sin fondo, le pone fondo blanco.
- (tú) La landing muestra 8 fotos de estilos comunes. Son de Unsplash, sin rostros reconocibles, con crédito y con la aclaración de que no son trabajos hechos con TintaFija.
- El estudio de ejemplo no acepta reservas, para no guardar datos de curiosos.
- `npm run demo` solo toca el estudio marcado como demo.
- La página de reservas no descarga la librería de Supabase, para que cargue rápido con datos móviles.

## Precio, textos legales y Google Play

- (tú) $19 USD al mes. Se muestra como precio por estudio, no por tatuador. La app todavía no cobra la mensualidad.
- (tú) Dominio `tintafija.kodyai.cloud`, publicado en Cloudflare Pages. El plan gratis de Vercel no permite uso comercial.
- El dueño elimina su cuenta en `/eliminar-cuenta`, desde el panel o la web. Google Play pide las dos vías. Debe escribir "ELIMINAR".
- El borrado es inmediato y total: estudio, citas, fotos y comprobantes. No hay periodo de gracia, para no guardar datos que alguien pidió borrar.
- Al eliminar la cuenta no se avisa a los clientes con cita. La página le pide al dueño cancelarlas antes.
- Un cliente no tiene cuenta. Para borrar sus datos escribe al estudio o al correo de contacto.
- La app de Android abrirá directo el panel. La mensualidad no se vende dentro de la app, porque Google exigiría usar su sistema de cobro.

## No se hizo

- Correos con el nombre del estudio como remitente, reservas de varias sesiones y vista previa del estudio al compartir el link.
