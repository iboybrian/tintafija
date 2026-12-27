// Crea .env y supabase/functions/.env para desarrollo local. No toca los que ya existen.
import { execSync } from 'node:child_process'
import { copyFileSync, constants, existsSync, readFileSync, writeFileSync } from 'node:fs'

if (existsSync('.env')) console.log('.env ya existe, no lo toco.')
else {
  const salida = execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const llaves = JSON.parse(salida.slice(salida.indexOf('{')))
  writeFileSync('.env', readFileSync('.env.example', 'utf8')
    .replace(/^(VITE_SUPABASE_PUBLISHABLE_KEY=).*$/m, `$1${llaves.PUBLISHABLE_KEY}`)
    .replace(/^(SUPABASE_SECRET_KEY=).*$/m, `$1${llaves.SECRET_KEY}`))
  console.log('.env creado.')
}
const funciones = 'supabase/functions/.env'
if (!existsSync(funciones) && existsSync(`${funciones}.example`)) {
  copyFileSync(`${funciones}.example`, funciones, constants.COPYFILE_EXCL)
  console.log(`${funciones} creado. Reinicia Supabase para que lo lea.`)
}
