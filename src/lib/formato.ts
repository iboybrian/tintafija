const fmt = (zona: string, opciones: Intl.DateTimeFormatOptions, idioma = 'es-GT') =>
  new Intl.DateTimeFormat(idioma, { timeZone: zona, ...opciones })

/** Día local como AAAA-MM-DD, para agrupar y comparar. */
export const diaLocal = (momento: string | Date, zona: string) =>
  fmt(zona, { year: 'numeric', month: '2-digit', day: '2-digit' }, 'en-CA').format(new Date(momento))

/** "8:00 am" en vez de "8:00 a. m.", para no terminar una frase con dos puntos seguidos. */
const corta = (t: string) => t.replace(/([ap])\.\s?m\./, '$1m')

export const hora = (iso: string, zona: string) => corta(fmt(zona, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso)))

/** Hora local como HH:MM, para campos de formulario. */
export const hora24 = (iso: string, zona: string) =>
  fmt(zona, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))

export const fechaHora = (iso: string, zona: string) =>
  corta(fmt(zona, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)))

/** Formatea un AAAA-MM-DD sin moverlo de zona. */
export const nombreDia = (dia: string, opciones: Intl.DateTimeFormatOptions) =>
  fmt('UTC', opciones).format(new Date(`${dia}T12:00:00Z`))

export const sumarDias = (dia: string, n: number) =>
  new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

export const lunesDe = (dia: string) => sumarDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7))

export const dinero = (monto: number, moneda: string) =>
  new Intl.NumberFormat('es-GT', { style: 'currency', currency: moneda }).format(monto)

export const duracion = (min: number) =>
  [min >= 60 && `${Math.floor(min / 60)} h`, min % 60 > 0 && `${min % 60} min`].filter(Boolean).join(' ')

export const linkWhatsapp = (numero: string, texto: string) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
