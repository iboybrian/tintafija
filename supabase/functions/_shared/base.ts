import { createClient } from 'npm:@supabase/supabase-js@2'

const llaves = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')
export const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  llaves.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
)
