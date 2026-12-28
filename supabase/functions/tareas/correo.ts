// Asunto, texto y HTML de cada correo de citas. El de las cuentas está en supabase/templates.
export type Correo = {
  id: string; tipo: string; para: string; estudio: string; estudio_whatsapp: string; zona_horaria: string; moneda: string
  cliente: string; tatuador: string; servicio: string; inicio: string; anticipo: number; vence_en: string | null
  motivo: string | null; cita_id: string; token: string; logo: string | null
}

type Contenido = {
  asunto: string; titulo: string; intro: string; motivo?: string; aviso?: string; nota?: string
  boton?: [string, string]
  /** Con la cita confirmada el mandala va entintado; antes, punteado como esténcil. */
  fija?: boolean
}

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function redactar(c: Correo, app: string, logos: string) {
  const parte = (iso: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('es-GT', { timeZone: c.zona_horaria, ...o }).format(new Date(iso)).replace(/([ap])\.\s?m\./, '$1m')
  const completa = (iso: string) => parte(iso, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  const monto = new Intl.NumberFormat('es-GT', { style: 'currency', currency: c.moneda }).format(c.anticipo)
  const plazo = c.vence_en ? completa(c.vence_en) : ''
  const linkCita = `${app}/cita/${c.token}`
  const alDueno = c.tipo === 'comprobante'

  const tipos: Record<string, Contenido> = {
    reserva: {
      asunto: `Sube tu comprobante para confirmar en ${c.estudio}`,
      titulo: 'Apartamos tu horario',
      intro: `Hola, ${c.cliente}. Para confirmarlo, envía el anticipo de ${monto} al estudio y sube tu comprobante.`,
      aviso: `Tienes hasta el ${plazo}. Después, el horario se libera.`,
      nota: 'Este link es privado. Guárdalo para ver tu cita y subir el comprobante.',
      boton: ['Ver cómo pagar', linkCita],
    },
    comprobante: {
      asunto: `Comprobante por revisar: ${c.cliente}`,
      titulo: 'Tienes un comprobante por revisar',
      intro: `${c.cliente} subió su comprobante de ${monto}. El horario sigue apartado hasta que decidas.`,
      boton: ['Revisar comprobante', `${app}/panel/cita/${c.cita_id}`],
    },
    confirmada: {
      asunto: `Tu cita en ${c.estudio} está confirmada`,
      titulo: 'Tu cita está confirmada',
      intro: `Hola, ${c.cliente}. El estudio aprobó tu cita. Te esperan.`,
      boton: ['Ver mi cita', linkCita], fija: true,
    },
    rechazado: {
      asunto: `${c.estudio} no aprobó tu comprobante`,
      titulo: 'Tu comprobante no fue aprobado',
      intro: `Hola, ${c.cliente}. Tu horario sigue apartado y puedes subir otro.`,
      motivo: c.motivo ?? '',
      aviso: `Tienes hasta el ${plazo}. Después, el horario se libera.`,
      boton: ['Subir otro comprobante', linkCita],
    },
    cancelada: {
      asunto: `${c.estudio} canceló tu cita`,
      titulo: 'El estudio canceló tu cita',
      intro: `Hola, ${c.cliente}. Esta cita ya no está en la agenda:`,
    },
    reprogramada: {
      asunto: `Cambió el horario de tu cita en ${c.estudio}`,
      titulo: 'Tu cita tiene nuevo horario',
      intro: `Hola, ${c.cliente}. El estudio cambió tu cita. Este es el nuevo horario:`,
      boton: ['Ver mi cita', linkCita],
    },
    recordatorio_48: {
      asunto: `Recordatorio: tu cita en ${c.estudio}`,
      titulo: 'Se acerca tu cita',
      intro: `Hola, ${c.cliente}. Si no puedes llegar, avísale al estudio cuanto antes.`,
      boton: ['Ver mi cita', linkCita], fija: true,
    },
    recordatorio_3: {
      asunto: `Tu cita en ${c.estudio} es en unas horas`,
      titulo: 'Tu cita es en unas horas',
      intro: `Hola, ${c.cliente}. ¡Te esperan!`,
      boton: ['Ver mi cita', linkCita], fija: true,
    },
  }
  const { asunto, titulo, intro, motivo, aviso, nota, boton, fija } = tipos[c.tipo]
  const whatsapp = `https://wa.me/${c.estudio_whatsapp}`

  const fila = (contenido: string, estilo: string) => `<tr><td align="center" style="${estilo}">${contenido}</td></tr>`
  const dato = (nombre: string, valor: string) => `<tr>
<td style="padding:12px 0;border-top:1px solid #34343a;font-size:15px;color:#a3a5ae">${nombre}</td>
<td align="right" style="padding:12px 0 12px 16px;border-top:1px solid #34343a;font-size:15px;font-weight:bold;color:#ffffff">${escapar(valor)}</td></tr>`
  const mandala = `${app}/correo-mandala${fija ? '' : '-punteado'}.png`

  const encabezado = alDueno ? 'TintaFija' : c.logo
    ? `<img src="${logos}/${c.logo}" width="220" height="110" alt="${escapar(c.estudio)}" style="display:block;margin:0 auto;border:0">`
    : escapar(c.estudio)

  return {
    asunto,
    text: [
      titulo, intro, ...(motivo ? [`Motivo: ${motivo}`] : []), `${c.servicio} con ${c.tatuador}, ${completa(c.inicio)}.`,
      ...(aviso ? [aviso] : []), ...(boton ? [`${boton[0]}: ${boton[1]}`] : []), ...(nota ? [nota] : []),
      ...(alDueno ? [] : [`¿Dudas? Escribe al estudio: ${whatsapp}`]),
    ].join('\n\n'),
    html: `<div lang="es" style="background:#f4f5f6;padding:32px 12px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${escapar(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0e0e10" style="max-width:520px;margin:0 auto;background:#0e0e10;border-radius:16px;overflow:hidden">
${fila(encabezado, 'padding:28px 24px 20px;font-size:18px;font-weight:bold;color:#d4af37')}
${fila(`<img src="${mandala}" width="520" alt="" style="display:block;width:100%;max-width:520px;height:auto;border:0">`, 'font-size:0;line-height:0;border-bottom:1px solid #d4af37')}
${fila(titulo, 'padding:36px 28px 0;font-size:32px;line-height:1.15;font-weight:bold;letter-spacing:-0.5px;color:#ffffff')}
${fila(escapar(intro), 'padding:14px 28px 0;font-size:17px;line-height:1.5;color:#d9d9de')}
${motivo ? fila(`Motivo: ${escapar(motivo)}`, 'padding:14px 28px 0;font-size:17px;line-height:1.5;font-weight:bold;color:#ffffff') : ''}
<tr><td style="padding:28px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#1a1a1d" style="background:#1a1a1d;border-radius:12px"><tr><td style="padding:24px 22px 10px">
<div style="text-align:center;font-size:16px;color:#d9d9de">${parte(c.inicio, { weekday: 'long' })}</div>
<div style="text-align:center;font-size:30px;line-height:1.25;font-weight:bold;letter-spacing:-0.5px;color:#d4af37">${parte(c.inicio, { day: 'numeric', month: 'long' })}</div>
<div style="text-align:center;padding-bottom:20px;font-size:20px;line-height:1.4;font-weight:bold;color:#ffffff">${parte(c.inicio, { hour: 'numeric', minute: '2-digit' })}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${alDueno ? dato('Cliente', c.cliente) : ''}${dato('Servicio', c.servicio)}${dato('Tatuador', c.tatuador)}${plazo || alDueno ? dato('Anticipo', monto) : ''}
</table></td></tr></table></td></tr>
${aviso ? fila(escapar(aviso), 'padding:20px 28px 0;font-size:16px;line-height:1.5;color:#d4af37') : ''}
${boton ? `<tr><td style="padding:24px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#d4af37" style="background:#d4af37;border-radius:10px"><a href="${boton[1]}" style="display:block;padding:17px 20px;font-size:17px;font-weight:bold;color:#0e0e10;text-decoration:none">${boton[0]}</a></td></tr></table></td></tr>` : ''}
${nota ? fila(nota, 'padding:20px 28px 0;font-size:14px;line-height:1.5;color:#a3a5ae') : ''}
${alDueno ? '' : fila(`¿Dudas? <a href="${whatsapp}" style="color:#d4af37">Escribe al estudio por WhatsApp</a>`, 'padding:20px 28px 0;font-size:14px;line-height:1.5;color:#a3a5ae')}
${fila('', 'height:36px;font-size:0;line-height:0')}
</table>
</div>`,
  }
}
