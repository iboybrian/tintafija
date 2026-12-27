import { useEffect, useRef, useState } from 'react'

type Api = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string
  remove: (id: string) => void
}
declare global {
  interface Window { turnstile?: Api }
}

let carga: Promise<void> | undefined
const cargar = () => (carga ??= new Promise((listo, fallo) => {
  const s = document.createElement('script')
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  s.onload = () => listo()
  s.onerror = () => { carga = undefined; fallo() }
  document.head.append(s)
}))

/** Cada token sirve una vez: cambia la `key` del componente para pedir otro. */
export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const caja = useRef<HTMLDivElement>(null)
  const [fallo, setFallo] = useState(false)
  const avisar = useRef(onToken)
  avisar.current = onToken

  useEffect(() => {
    let id: string | undefined
    let vivo = true
    cargar().then(() => {
      if (!vivo || !caja.current) return
      id = window.turnstile!.render(caja.current, {
        sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
        language: 'es',
        size: caja.current.clientWidth < 300 ? 'compact' : 'flexible', // flexible mide 300 px como mínimo
        callback: (t: string) => avisar.current(t),
        'expired-callback': () => avisar.current(''),
      })
    }).catch(() => vivo && setFallo(true))
    return () => {
      vivo = false
      if (id) window.turnstile!.remove(id)
    }
  }, [])

  return (
    <div className="-mx-1">
      <div ref={caja} className="min-h-16" />
      {fallo && <p role="alert" className="text-alerta">No cargó la verificación. Revisa tu conexión y recarga la página.</p>}
    </div>
  )
}
