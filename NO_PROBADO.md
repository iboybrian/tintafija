# Lo que no quedó probado

Todo lo automático corre contra Supabase local. Esto queda pendiente.

## Solo se puede probar en producción

- **Correos en Gmail.** Resend ya entrega los de citas a su dirección de prueba. Falta ver cómo se ven en Gmail y si caen en spam.
- **Turnstile con claves reales.** Las pruebas usan la clave de Cloudflare que siempre aprueba. Falta ver que rechace bots.
- **Límite de solicitudes por IP.** Usa la cabecera `cf-connecting-ip`. En local la ponen las pruebas; falta confirmar que en Supabase llega con la IP del cliente y que no se puede falsificar.
- **El estudio de ejemplo.** Falta crearlo en producción y abrir `/estudio-demo` directo.
- **Google Play.** No se ha empaquetado la app ni se ha enviado a revisión. Los pasos están en [PLAY_STORE.md](PLAY_STORE.md).

## Dispositivos

- Solo se probó en Chromium con pantalla de 360 px simulada. Falta un iPhone con Safari, un Android real y el navegador interno de Instagram, que es donde se abrirá casi siempre.
- Fotos HEIC de iPhone: se espera que iOS las convierta a JPG al elegirlas. Si no lo hace, el cliente ve un mensaje de formato no aceptado.
- No se probó con lector de pantalla.

## Situaciones

- Zonas horarias con cambio de hora, como Chile o Paraguay. Las pruebas usan Guatemala, que no cambia.
- Monedas distintas de GTQ.
- Mucha carga: cientos de estudios o miles de citas.
- El recordatorio de 48 y 3 horas se probó moviendo la fecha de la cita, no esperando el tiempo real.
- El botón de WhatsApp: se revisó el link, no se abrió la app.

## Fuera del código

- El aviso de privacidad y los términos son un borrador sin revisión legal.
