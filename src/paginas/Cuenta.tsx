import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Mandala } from '../componentes/Mandala'
import { Turnstile } from '../componentes/Turnstile'
import { Aviso, Campo, Marca } from '../componentes/ui'
import { mensajeError, supabase } from '../lib/supabase'

type Resultado = { error: { code?: string; message: string } | null }

function Formulario({ titulo, boton, captcha = true, enviar, listo, children, pie }: {
  titulo: string
  boton: string
  captcha?: boolean
  enviar: (datos: FormData, captchaToken: string) => Promise<Resultado>
  listo: () => ReactNode
  children: ReactNode
  pie?: ReactNode
}) {
  const [token, setToken] = useState('')
  const [intento, setIntento] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [fin, setFin] = useState<ReactNode>(null)

  async function alEnviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    setOcupado(true)
    setError('')
    const r = await enviar(new FormData(ev.currentTarget), token)
    setOcupado(false)
    if (r.error) {
      setError(mensajeError(r.error))
      setToken('')
      setIntento((n) => n + 1)
    } else setFin(listo())
  }

  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <div className="oscuro relative overflow-hidden bg-tinta px-4 py-3 text-white lg:p-8">
        <Marca />
        <Mandala fija className="absolute -right-24 -bottom-40 w-80 lg:top-1/2 lg:right-1/2 lg:bottom-auto lg:w-[34rem] lg:translate-x-1/2 lg:-translate-y-1/2" />
      </div>
      <div className="mx-auto grid w-full max-w-md content-start gap-6 px-4 py-8 lg:content-center">
        <div className="hoja grid gap-4">
          <h1>{titulo}</h1>
          {fin ?? (
            <form onSubmit={alEnviar} className="grid gap-4">
              {children}
              {captcha && <Turnstile key={intento} onToken={setToken} />}
              <Aviso>{error}</Aviso>
              <button className="boton" disabled={ocupado || (captcha && !token)}>{boton}</button>
            </form>
          )}
        </div>
        {pie}
      </div>
    </main>
  )
}

const Correo = () => (
  <Campo etiqueta="Correo">
    {(p) => <input {...p} name="correo" type="email" autoComplete="email" required className="entrada" />}
  </Campo>
)
const Clave = ({ nueva }: { nueva?: boolean }) => (
  <Campo etiqueta={nueva ? 'Nueva contraseña' : 'Contraseña'} ayuda={nueva ? 'Al menos 8 caracteres.' : undefined}>
    {(p) => (
      <input {...p} name="clave" type="password" required minLength={nueva ? 8 : undefined}
        autoComplete={nueva ? 'new-password' : 'current-password'} className="entrada" />
    )}
  </Campo>
)
const texto = (d: FormData, campo: string) => String(d.get(campo)).trim()

export function Entrar() {
  const ir = useNavigate()
  const destino = useLocation().state?.volver ?? '/panel'
  return (
    <Formulario titulo="Entra a tu estudio" boton="Entrar" listo={() => { ir(destino); return null }}
      enviar={(d, captchaToken) => supabase.auth.signInWithPassword({
        email: texto(d, 'correo'), password: String(d.get('clave')), options: { captchaToken },
      })}
      pie={<p>¿No tienes cuenta? <Link className="enlace" to="/registro">Crea tu estudio</Link></p>}>
      <Correo />
      <Clave />
      <Link className="enlace" to="/recuperar">Olvidé mi contraseña</Link>
    </Formulario>
  )
}

export function Registro() {
  return (
    <Formulario titulo="Crea tu cuenta" boton="Crear cuenta"
      listo={() => <p>Revisa tu correo y abre el enlace para confirmar tu cuenta. Después creas tu estudio.</p>}
      enviar={(d, captchaToken) => supabase.auth.signUp({
        email: texto(d, 'correo'), password: String(d.get('clave')),
        options: { captchaToken, emailRedirectTo: `${location.origin}/panel` },
      })}
      pie={<p>¿Ya tienes cuenta? <Link className="enlace" to="/entrar">Entra a tu estudio</Link></p>}>
      <Correo />
      <Clave nueva />
      <p className="text-sm text-gris">
        Al crear tu cuenta aceptas los <Link className="enlace" to="/terminos" target="_blank">términos</Link> y el{' '}
        <Link className="enlace" to="/privacidad" target="_blank">aviso de privacidad</Link>.
      </p>
    </Formulario>
  )
}

export function Recuperar() {
  return (
    <Formulario titulo="Recupera tu contraseña" boton="Enviar enlace"
      listo={() => <p>Si ese correo tiene una cuenta, ya va en camino un enlace para cambiar la contraseña.</p>}
      enviar={(d, captchaToken) => supabase.auth.resetPasswordForEmail(texto(d, 'correo'), {
        captchaToken, redirectTo: `${location.origin}/nueva-clave`,
      })}>
      <Correo />
    </Formulario>
  )
}

export function NuevaClave() {
  return (
    <Formulario titulo="Elige una nueva contraseña" boton="Guardar contraseña" captcha={false}
      listo={() => <p>Contraseña guardada. <Link className="enlace" to="/panel">Ir a mi agenda</Link></p>}
      enviar={async (d) => {
        const { data } = await supabase.auth.getSession()
        if (!data.session) {
          return { error: { code: 'P0001', message: 'Este enlace ya venció. Pide uno nuevo en “Olvidé mi contraseña”.' } }
        }
        return supabase.auth.updateUser({ password: String(d.get('clave')) })
      }}>
      <Clave nueva />
    </Formulario>
  )
}
