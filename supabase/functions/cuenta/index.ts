// Borra la cuenta de quien llama, con su estudio, sus citas y sus archivos. No se puede deshacer.
import { db } from '../_shared/base.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (datos: unknown, status = 200) => Response.json(datos, { status, headers: CORS })

async function borrarArchivos(estudio: string) {
  const { error } = await db.storage.from('logos').remove([`${estudio}/logo.png`])
  if (error) throw error
  const privado = db.storage.from('privado')
  while (true) {
    const { data, error } = await privado.list(estudio, { limit: 1000 })
    if (error) throw error
    if (!data.length) return
    const { data: borrados, error: e } = await privado.remove(data.map((f) => `${estudio}/${f.name}`))
    if (e) throw e
    if (!borrados.length) throw new Error(`No se pudieron borrar los archivos de ${estudio}`)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'No existe.' }, 404)
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '')
    const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } }
    if (!user) return json({ error: 'Entra a tu cuenta para eliminarla.' }, 401)

    const { data: estudio, error } = await db.from('estudios').select('id').eq('dueno_id', user.id).maybeSingle()
    if (error) throw error
    // Archivos primero: si algo falla, la cuenta sigue viva y se puede reintentar.
    if (estudio) await borrarArchivos(estudio.id)
    // El estudio, sus citas y sus correos se van en cascada.
    const { error: e } = await db.auth.admin.deleteUser(user.id)
    if (e) throw e
    // Otra vez, por si un cliente subió algo mientras tanto.
    if (estudio) await borrarArchivos(estudio.id)
    return json({ ok: true })
  } catch (e) {
    console.error(e)
    return json({ error: 'No se pudo eliminar la cuenta. Intenta de nuevo en unos minutos.' }, 500)
  }
})
