// Crea o refresca el estudio de ejemplo (/estudio-demo). Todos los datos son inventados.
// Usa VITE_SUPABASE_URL y SUPABASE_SECRET_KEY del entorno o de .env. Solo toca el estudio marcado como demo.
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile() // no pisa variables que ya vengan del entorno
const db = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data }
const SLUG = 'estudio-demo'

let estudio = ok(await db.from('estudios').select().eq('slug', SLUG).maybeSingle())
if (estudio && !estudio.es_demo) throw new Error(`/${SLUG} existe y no es un demo. No toco nada.`)

if (!estudio) {
  const correo = process.env.DEMO_CORREO ?? 'demo@tintafija.test'
  const clave = randomBytes(12).toString('base64url')
  const { user } = ok(await db.auth.admin.createUser({ email: correo, password: clave, email_confirm: true }))
  estudio = ok(await db.from('estudios').insert({
    dueno_id: user.id, slug: SLUG, nombre: 'La Golondrina (ejemplo)', whatsapp: '50200000000', es_demo: true,
    instrucciones_pago: 'Datos inventados, no transfieras.',
  }).select().single())
  const base = { estudio_id: estudio.id }
  ok(await db.from('metodos_pago').insert({ ...base, nombre: 'Banco de Ejemplo', cuenta: '000-000000-0', titular: 'La Golondrina' }))
  const tatuadores = ok(await db.from('tatuadores').insert(['Inés Ficticia', 'Tomás Inventado', 'Rocío de Ejemplo'].map((nombre) => ({ ...base, nombre }))).select())
  ok(await db.from('servicios').insert([
    { ...base, nombre: 'Pequeño (hasta 5 cm)', duracion_min: 60, anticipo: 100 },
    { ...base, nombre: 'Mediano (hasta 15 cm)', duracion_min: 150, anticipo: 250 },
    { ...base, nombre: 'Sesión de medio día', duracion_min: 240, anticipo: 500 },
  ]))
  ok(await db.from('horarios').insert(tatuadores.flatMap((t, i) => [2, 3, 4, 5, 6].filter((d) => d !== 2 + i).map((dia_semana) => (
    { ...base, tatuador_id: t.id, dia_semana, abre: '10:00', cierra: '19:00' })))))
  console.log(`Demo creado. Para entrar al panel: ${correo} / ${clave}\nGuarda la contraseña: no se vuelve a mostrar.`)
}

// Citas de muestra alrededor de hoy. Sin correo del cliente, así que no se envía nada.
const base = { estudio_id: estudio.id }
const viejos = ok(await db.from('comprobantes').select('path').eq('estudio_id', estudio.id)).map((c) => c.path).filter(Boolean)
if (viejos.length) ok(await db.storage.from('privado').remove(viejos))
ok(await db.from('citas').delete().eq('estudio_id', estudio.id))
const tatuadores = ok(await db.from('tatuadores').select().eq('estudio_id', estudio.id).order('creado_en').order('nombre'))
const servicios = ok(await db.from('servicios').select().eq('estudio_id', estudio.id).order('duracion_min'))
const hoy = new Date(Date.now() - 6 * 36e5).toISOString().slice(0, 10)
const cuando = (dias, hora) => new Date(Date.parse(`${hoy}T${hora}:00-06:00`) + dias * 864e5)
const citas = ok(await db.from('citas').insert([
  [-9, '10:00', 0, 1, 'llego', 'Persona Ficticia A', 'Antebrazo', '12 cm', 'Rama de café'],
  [-8, '14:00', 1, 0, 'llego', 'Persona Ficticia B', 'Muñeca', '4 cm', 'Luna en línea fina'],
  [-7, '11:00', 2, 0, 'no_llego', 'Persona Ficticia C', 'Tobillo', '5 cm', 'Colibrí'],
  [-2, '10:00', 0, 2, 'llego', 'Persona Ficticia D', 'Espalda', '20 cm', 'Quetzal, primera sesión'],
  [1, '10:00', 0, 1, 'confirmada', 'Persona Ficticia E', 'Hombro', '10 cm', 'Golondrina tradicional'],
  [1, '14:00', 1, 0, 'pendiente', 'Persona Ficticia F', 'Tobillo', '3 cm', 'Ola'],
  [2, '11:00', 2, 1, 'en_revision', 'Persona Ficticia G', 'Pierna', '15 cm', 'Jaguar en puntillismo'],
  [3, '15:00', 0, 0, 'confirmada', 'Persona Ficticia H', 'Dedo', '2 cm', 'Letra M'],
].map(([dias, hora, t, s, estado, cliente_nombre, zona_cuerpo, tamano, descripcion]) => {
  const inicio = cuando(dias, hora)
  const pagada = ['llego', 'no_llego', 'confirmada'].includes(estado)
  return {
    ...base, tatuador_id: tatuadores[t].id, servicio_id: servicios[s].id, inicio, estado, origen: 'manual',
    fin: new Date(+inicio + servicios[s].duracion_min * 6e4), cliente_nombre, cliente_whatsapp: '50200000000',
    zona_cuerpo, tamano, descripcion, anticipo: servicios[s].anticipo,
    anticipo_aprobado_en: pagada ? new Date() : null, confirmada_en: pagada ? new Date() : null,
    vence_en: estado === 'pendiente' ? cuando(1, '08:00') : null,
  }
})).select())

const texto = 'BT /F1 18 Tf 40 100 Td (Comprobante de ejemplo, sin valor) Tj ET'
const pdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${texto.length}>>stream
${texto}
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>`
const path = `${estudio.id}/demo-${Date.now()}.pdf`
ok(await db.storage.from('privado').upload(path, pdf, { contentType: 'application/pdf' }))
ok(await db.from('comprobantes').insert({ ...base, cita_id: citas.find((c) => c.estado === 'en_revision').id, path }))
console.log(`Listo: ${citas.length} citas de ejemplo en /${SLUG}`)
