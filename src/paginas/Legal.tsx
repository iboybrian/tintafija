import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EnlacesLegales, Marca } from '../componentes/ui'
import { ACTUALIZADO, CONTACTO, RESPONSABLE } from '../lib/legal'

export function Documento({ titulo, children }: { titulo: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${titulo} | TintaFija`
    return () => { document.title = 'TintaFija' }
  }, [titulo])
  return (
    <>
      <header className="oscuro bg-tinta px-4 py-2 text-white"><div className="mx-auto max-w-2xl"><Marca /></div></header>
      <main className="mx-auto grid max-w-2xl grid-cols-1 gap-4 px-4 pt-8 pb-16 wrap-anywhere [&_h2]:mt-4 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-1.5 [&_ul]:pl-5">
        <h1 className="text-3xl!">{titulo}</h1>
        {children}
      </main>
    </>
  )
}

export function Privacidad() {
  return (
    <Documento titulo="Aviso de privacidad">
      <p className="text-gris">Actualizado el {ACTUALIZADO}.</p>
      <p>
        Este es el aviso (o política) de privacidad de TintaFija, tanto en la web como en la app. El responsable
        de TintaFija es {RESPONSABLE}. Para cualquier duda o solicitud sobre tus datos, escribe a {CONTACTO}.
      </p>

      <h2>Quién decide sobre tus datos</h2>
      <p>
        Si reservas una cita, el estudio de tatuajes decide para qué usa tus datos. TintaFija los guarda y los
        procesa para ese estudio. Si tienes un estudio, TintaFija es responsable de los datos de tu cuenta.
      </p>

      <h2>Qué datos guardamos</h2>
      <ul>
        <li><strong>Dueños de estudio:</strong> correo, contraseña (guardada de forma que nadie puede leerla), nombre, WhatsApp y logo del estudio (el logo es público), nombres de sus tatuadores, horarios, servicios y métodos de pago (los ve quien reserva).</li>
        <li><strong>Clientes que reservan:</strong> nombre, WhatsApp, correo, zona del cuerpo, tamaño e idea del tatuaje, fotos de referencia si las suben, comprobante del anticipo y si confirmaron ser mayores de edad.</li>
        <li><strong>Datos técnicos:</strong> dirección IP y datos del navegador, para iniciar sesión, limitar abusos y distinguir personas de bots.</li>
      </ul>
      <p>
        No pedimos datos médicos, tarjetas ni claves de banco. No los escribas en la descripción. Si tu comprobante
        muestra datos que no hacen falta, tápalos antes de subirlo.
      </p>

      <h2>Para qué los usamos</h2>
      <ul>
        <li>Mostrar la agenda, apartar horarios y revisar anticipos.</li>
        <li>Enviar correos sobre la cita y sobre tu cuenta.</li>
        <li>Proteger el servicio contra abusos.</li>
      </ul>
      <p>No vendemos datos, no mostramos anuncios y no usamos rastreadores de publicidad.</p>

      <h2>Con quién se comparten</h2>
      <p>Los datos de una reserva los ve el estudio donde reservaste. También usamos estos proveedores, solo para que TintaFija funcione:</p>
      <ul>
        <li><strong>Supabase:</strong> base de datos, cuentas y archivos.</li>
        <li><strong>Resend:</strong> envío de correos.</li>
        <li><strong>Cloudflare Turnstile:</strong> protección contra bots.</li>
        <li><strong>El proveedor de alojamiento web:</strong> entrega las páginas y recibe tu dirección IP.</li>
      </ul>
      <p>
        Sus servidores pueden estar fuera de tu país. Si abres WhatsApp o el link de pago de un estudio, aplican las
        reglas de esos servicios. También podemos entregar datos si una autoridad competente lo exige por ley.
      </p>

      <h2>Cuánto tiempo los guardamos</h2>
      <ul>
        <li>Fotos y comprobantes: hasta 90 días después de la fecha de la cita.</li>
        <li>Datos de la cita: mientras el estudio tenga su cuenta, o hasta que pidas borrarlos.</li>
        <li>Datos de la cuenta y del estudio: hasta que el dueño la elimine.</li>
        <li>Direcciones IP que usamos para limitar abusos: hasta 3 días.</li>
      </ul>
      <p>Los registros técnicos y las copias de seguridad de los proveedores pueden conservar datos por un tiempo limitado después de borrarlos.</p>

      <h2>Cómo los protegemos</h2>
      <p>
        Los datos viajan cifrados. Cada estudio solo puede leer lo suyo. Las fotos y los comprobantes están en un
        espacio privado, y se abren con enlaces que vencen. El link de tu cita es privado: quien lo tenga puede verla.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Puedes pedir una copia de tus datos, corregirlos o borrarlos. Si eres cliente, escríbele al estudio o a {CONTACTO}.
        Si tienes un estudio, puedes corregirlos en Configuración y{' '}
        <Link className="enlace" to="/eliminar-cuenta">eliminar tu cuenta</Link> cuando quieras.
      </p>

      <h2>Menores de edad</h2>
      <p>TintaFija es para mayores de 18 años. Si un menor nos dio sus datos, escríbenos y los borramos.</p>

      <h2>Cambios</h2>
      <p>Si cambiamos este aviso, publicamos aquí la nueva versión con su fecha. Si el cambio es importante, avisamos por correo a los dueños de estudio.</p>
      <footer><EnlacesLegales /></footer>
    </Documento>
  )
}

export function Terminos() {
  return (
    <Documento titulo="Términos de uso">
      <p className="text-gris">Actualizados el {ACTUALIZADO}.</p>
      <p>Estos términos aplican al usar TintaFija, un servicio de {RESPONSABLE}. Contacto: {CONTACTO}.</p>

      <h2>Qué hace TintaFija</h2>
      <p>
        TintaFija da a los estudios de tatuajes una agenda y una página de reservas. No hace tatuajes, no emplea
        a los tatuadores y no es parte del acuerdo entre el estudio y su cliente.
      </p>

      <h2>El dinero del anticipo</h2>
      <p>
        TintaFija no cobra, no recibe y no guarda anticipos. El cliente le paga directo al estudio. El estudio define
        su política de anticipo y responde por cobros, devoluciones y cambios.
      </p>

      <h2>Si tienes un estudio</h2>
      <ul>
        <li>Debes ser mayor de 18 años, dar datos reales y cuidar tu contraseña.</li>
        <li>Tú respondes por tus servicios, tus permisos, la higiene y la ley de tu país.</li>
        <li>Usa los datos de tus clientes solo para atender sus citas.</li>
        <li>Revisa cada comprobante en tu banco. TintaFija no confirma que el dinero haya llegado.</li>
        <li>El precio vigente está en la página de inicio. Si cambia, te avisamos por correo antes de aplicarlo.</li>
      </ul>

      <h2>Si reservas una cita</h2>
      <ul>
        <li>Debes ser mayor de 18 años y dar tus datos correctos.</li>
        <li>El horario se libera si no subes tu comprobante a tiempo.</li>
        <li>Lee la política de anticipo del estudio antes de aceptar.</li>
      </ul>

      <h2>Qué no se permite</h2>
      <ul>
        <li>Hacer reservas falsas o subir comprobantes alterados.</li>
        <li>Subir contenido ilegal, o fotos que no tienes derecho a usar.</li>
        <li>Intentar entrar a datos de otros o afectar el servicio.</li>
      </ul>
      <p>Podemos suspender una cuenta que incumpla estas reglas.</p>

      <h2>Tu contenido</h2>
      <p>Lo que subes sigue siendo tuyo. Solo nos permites guardarlo y mostrarlo para que el servicio funcione.</p>

      <h2>Disponibilidad y responsabilidad</h2>
      <p>
        Trabajamos para que TintaFija esté disponible, pero puede haber fallas y algún correo puede no llegar. En lo
        que la ley permita, no respondemos por ganancias perdidas ni por lo acordado entre un estudio y su cliente.
      </p>

      <h2>Terminar</h2>
      <p>
        Puedes <Link className="enlace" to="/eliminar-cuenta">eliminar tu cuenta</Link> cuando quieras. Nuestro{' '}
        <Link className="enlace" to="/privacidad">aviso de privacidad</Link> explica qué pasa con tus datos.
      </p>

      <h2>Ley y cambios</h2>
      <p>Se aplican las leyes de Guatemala. Si cambiamos estos términos, publicamos aquí la nueva versión con su fecha.</p>
      <footer><EnlacesLegales /></footer>
    </Documento>
  )
}
