# Subir TintaFija a Google Play

Revisado el 27 de diciembre de 2026 en las páginas de ayuda de Google Play. La app de Android será el mismo sitio, empaquetado como *Trusted Web Activity*: abre el panel a pantalla completa. Por eso el sitio debe estar publicado primero.

## Qué ya cumple

| Requisito | Dónde |
| --- | --- |
| [Política de privacidad](https://support.google.com/googleplay/android-developer/answer/10144311) pública y enlazada en la app | `/privacidad` |
| [Eliminar la cuenta](https://support.google.com/googleplay/android-developer/answer/13327111) desde la app | Configuración > Eliminar mi cuenta |
| Eliminar la cuenta desde la web | `/eliminar-cuenta` |
| Manifiesto e íconos para empaquetar | `public/manifest.webmanifest` |

## Qué te toca

1. Llena [legal.ts](src/lib/legal.ts). El nombre debe ser el mismo que uses como desarrollador en Google Play.
2. Publica el sitio con los pasos del [README](README.md).
3. Crea tu cuenta de desarrollador en Google Play. Si es personal y se creó después del 13 de noviembre de 2023, Google pide [12 testers durante 14 días seguidos](https://support.google.com/googleplay/android-developer/answer/14151465) antes de publicar.
4. Genera el paquete de Android en [PWABuilder](https://www.pwabuilder.com) con `https://tintafija.kodyai.cloud`. Debe apuntar a [Android 16 (API 36)](https://support.google.com/googleplay/android-developer/answer/11926878). Guarda la llave de firma: sin ella no podrás actualizar la app.
5. Guarda el archivo `assetlinks.json` en `public/.well-known/` y publica de nuevo. Usa la huella de la llave de firma de Google Play, que está en Play Console. Sin esto, la app muestra la barra del navegador.
6. En **Acceso a la app**, dale a Google un usuario de prueba con un estudio ya configurado.

## Formulario de seguridad de los datos

Punto de partida. Tú respondes por lo que declares, así que compáralo con las definiciones del formulario.

| Dato | Se recopila | Para qué |
| --- | --- | --- |
| Nombre | Sí | Funciones de la app |
| Correo | Sí | Funciones de la app, cuenta |
| Teléfono | Sí | Funciones de la app |
| Fotos (referencias y comprobantes) | Sí, opcional | Funciones de la app |
| Otro contenido del usuario (idea, zona y tamaño del tatuaje) | Sí | Funciones de la app |
| Información de pago del usuario (cuentas en instrucciones de pago y comprobantes) | Sí | Funciones de la app |
| Ubicación, contactos, salud | No | |

- Los datos viajan cifrados: sí.
- El usuario puede pedir que se borren: sí, en `https://tintafija.kodyai.cloud/eliminar-cuenta`.
- Se comparten con terceros: Supabase, Resend, Cloudflare y el alojamiento son proveedores que trabajan para TintaFija. Google [no cuenta eso como compartir](https://support.google.com/googleplay/android-developer/answer/10787469).
- Edad: mayores de 18 años. Anuncios: no.

## El cobro de los $17

No vendas la mensualidad dentro de la app ni pongas un enlace a una página de pago. Google [exige su propio sistema de cobro](https://support.google.com/googleplay/android-developer/answer/9858738) para suscripciones digitales. Sí [se permite](https://support.google.com/googleplay/android-developer/answer/10281818) que el dueño pague fuera y solo entre con su cuenta. El anticipo del tatuaje no tiene ese problema, porque paga un servicio físico.
