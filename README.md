# TintaFija

Reservas con anticipo para estudios de tatuajes pequeños. El estudio pone su link en la bio, el cliente aparta horario y sube su comprobante, y el dueño decide. La app nunca cobra ni guarda dinero.

- Qué se decidió y por qué: [DECISIONES.md](DECISIONES.md)
- Qué no quedó probado: [NO_PROBADO.md](NO_PROBADO.md)
- Cómo subirla a Google Play: [PLAY_STORE.md](PLAY_STORE.md)

## Correrlo en tu máquina

Necesitas Node 22.12 o más nuevo y Docker encendido. En Windows usa PowerShell: desde Git Bash, `supabase start` falla al copiar un archivo.

```powershell
npm install
npm run db              # arranca Supabase local
npm run env             # crea .env y supabase/functions/.env
npx supabase stop       # reinicia para que las funciones lean su .env
npm run db
npm run demo            # crea /estudio-demo y muestra la clave de su panel
npm run dev             # http://127.0.0.1:5173
```

Los correos locales no salen a internet. Se leen en http://127.0.0.1:54324.

Pruebas, con Supabase local encendido:

```powershell
npx playwright install chromium   # solo la primera vez
npm test
```

## Publicarlo: los pasos que te tocan

Hazlos en este orden, porque cada uno usa datos del anterior. Ten a mano un archivo privado para ir guardando claves. El sitio va en `tintafija.kodyai.cloud`.

### 1. Cuentas y DNS

1. Crea una cuenta gratis en [Cloudflare](https://dash.cloudflare.com). Ahí van el sitio y la protección contra bots.
2. El DNS de `kodyai.cloud` se queda en Hostinger. No cambies sus servidores DNS ni los registros que ya existen: ahí viven otros sitios.

### 2. Supabase

1. El proyecto ya existe: [uwezrbkmjcncfismgmor](https://supabase.com/dashboard/project/uwezrbkmjcncfismgmor). Ten a mano la contraseña de su base de datos.
2. En **Settings > API Keys**, copia la *Publishable key* y la *Secret key*. La secreta nunca va en el sitio ni en el código.
3. La base de datos ya está subida. Para subir migraciones nuevas más adelante:

   ```powershell
   npx supabase login
   npx supabase link --project-ref uwezrbkmjcncfismgmor
   npx supabase db push --remote
   ```

No uses `supabase config push`: la configuración del repositorio es para desarrollo y pondría claves de prueba en producción.

### 3. Resend (correo)

1. Crea una cuenta en [Resend](https://resend.com) y agrega `tintafija.kodyai.cloud` en **Domains**.
2. Copia los registros que te da en Hostinger > **Dominios** > `kodyai.cloud` > **DNS** y espera a que Resend diga *Verified*.
3. Crea una API key con permiso de envío y guárdala.

### 4. Turnstile (protección contra bots)

1. En Cloudflare > **Turnstile**, crea un widget en modo *Managed*.
2. Agrega como hostname `tintafija.kodyai.cloud`.
3. Guarda la *Site key* y la *Secret key*.

### 5. Conectar todo en Supabase

1. Genera un secreto para las tareas programadas y guárdalo:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. En **Edge Functions > Secrets**, crea estos valores. No definas `MAILPIT_URL`, que es solo local.

   | Nombre | Valor |
   | --- | --- |
   | `APP_URL` | `https://tintafija.kodyai.cloud` (sin barra final) |
   | `TURNSTILE_SECRET_KEY` | Secret key de Turnstile |
   | `RESEND_API_KEY` | API key de Resend |
   | `CORREO_REMITENTE` | `TintaFija <citas@tintafija.kodyai.cloud>` |
   | `TAREAS_SECRET` | el secreto que generaste |

3. Las funciones ya están publicadas. Si cambias alguna, publícalas de nuevo:

   ```powershell
   npx supabase functions deploy
   ```

4. En **SQL Editor**, guarda la dirección y el mismo secreto en Vault. Sin esto no sale ningún correo:

   ```sql
   select vault.create_secret('https://uwezrbkmjcncfismgmor.supabase.co', 'project_url');
   select vault.create_secret('EL_MISMO_TAREAS_SECRET', 'tareas_secret');
   ```

5. En **Authentication > URL Configuration**, pon `https://tintafija.kodyai.cloud` como *Site URL* y agrega `https://tintafija.kodyai.cloud/**` en *Redirect URLs*.
6. En **Authentication > Emails > SMTP Settings**, activa SMTP propio: host `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña tu API key de Resend y remitente `citas@tintafija.kodyai.cloud`. Es obligatorio: el correo de fábrica de Supabase solo le escribe a miembros de tu equipo, así que ningún dueño podría registrarse.
7. En **Authentication > Emails > Templates**, pega [confirmacion.html](supabase/templates/confirmacion.html) en *Confirm signup* y [recuperar.html](supabase/templates/recuperar.html) en *Reset password*. Cambia también los asuntos a español.
8. En **Authentication > Attack Protection**, activa CAPTCHA, elige Turnstile y pega la Secret key.
9. En **Authentication > Sign In / Providers**, confirma que *Confirm email* esté activo y pon 8 como largo mínimo de contraseña.

### 6. Publicar en Cloudflare Pages

1. Sube este repositorio a GitHub, en privado.
2. En Cloudflare > **Workers & Pages**, crea un proyecto de *Pages* conectado al repositorio, con nombre `tintafija`.
3. Comando de build: `npm run build`. Carpeta de salida: `dist`.
4. Agrega estas variables de entorno:

   | Nombre | Valor |
   | --- | --- |
   | `VITE_SUPABASE_URL` | `https://uwezrbkmjcncfismgmor.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key de Supabase |
   | `VITE_TURNSTILE_SITE_KEY` | Site key de Turnstile |
   | `NODE_VERSION` | `24` |

5. Cuando publique, abre **Custom domains** y agrega `tintafija.kodyai.cloud`. Hazlo antes del siguiente paso: [al revés, el dominio da error 522](https://developers.cloudflare.com/pages/configuration/custom-domains/).
6. En Hostinger > **Dominios** > `kodyai.cloud` > **DNS**, agrega un registro `CNAME` con nombre `tintafija` y el destino `.pages.dev` que te muestra Cloudflare.

### 7. Textos legales y estudio de ejemplo

1. Pon tu nombre o empresa y tu correo de contacto en [legal.ts](src/lib/legal.ts). Hazlo antes de publicar: hoy se ven como `[RESPONSABLE]` y `[CORREO DE CONTACTO]`.
2. Pídele a un abogado que revise el aviso y los términos en [Legal.tsx](src/paginas/Legal.tsx). Son un borrador.
3. Crea el estudio de ejemplo en producción. Guarda la contraseña que muestra:

   ```powershell
   $env:VITE_SUPABASE_URL="https://uwezrbkmjcncfismgmor.supabase.co"; $env:SUPABASE_SECRET_KEY="TU_SECRET_KEY"; npm run demo
   ```

   Cierra esa ventana al terminar. Si no, `npm run demo` seguiría apuntando a producción. Volver a correrlo solo actualiza las citas de ejemplo.

### 8. Antes de compartir el link

1. Crea una cuenta real, un estudio y una reserva desde tu celular.
2. Confirma que llegan los correos y que no caen en spam.
3. Si algún correo no llega, revisa **Edge Functions > tareas > Logs** y la columna `error` de la tabla `correos`.
4. Haz los puntos de [NO_PROBADO.md](NO_PROBADO.md) que dependen de producción.

## Costo mensual

Revisado el 27 de diciembre de 2026 en las páginas oficiales. Precios en dólares.

| Servicio | Plan gratis | Límites del plan gratis | Siguiente plan |
| --- | --- | --- | --- |
| [Supabase](https://supabase.com/pricing) | $0 | 500 MB de base de datos, 1 GB de archivos, 5 GB de tráfico, 500,000 llamadas a funciones, 50,000 usuarios activos, 2 proyectos. Sin respaldos. Se pausa tras 1 semana sin actividad | Pro, desde $25: 8 GB de base de datos, 100 GB de archivos, respaldos de 7 días y sin pausas |
| [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) | $0 | 500 builds al mes, uno a la vez | No lo necesitas |
| [Turnstile](https://developers.cloudflare.com/turnstile/plans/) | $0 | 20 widgets | No lo necesitas |
| [Resend](https://resend.com/pricing) | $0 | 100 correos al día, 3,000 al mes, 3 dominios | Pro, $20: 50,000 al mes, sin límite diario |

**Total para empezar:** $0 al mes. Ya tienes el dominio.

Qué se acaba primero:

- **Correos.** Una reserva completa usa unos 5: reserva, aviso al dueño, confirmación y dos recordatorios. El plan gratis alcanza para unas 20 reservas al día entre todos los estudios.
- **Respaldos y pausas.** Con el primer estudio que te pague, pasa Supabase a Pro. Sin respaldos, un error borra la agenda de tus clientes. Si el proyecto se pausa, no hay reservas ni recordatorios.
