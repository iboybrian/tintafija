import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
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
    <main className="mx-auto grid max-w-md gap-6 px-4 py-8">
      <Marca />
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
  return (
    <Formulario titulo="Entra a tu estudio" boton="Entrar" listo={() => { ir('/panel'); return null }}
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
