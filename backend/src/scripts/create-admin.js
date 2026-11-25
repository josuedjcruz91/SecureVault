import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { createDatabasePool, readDatabaseConfig, verifyConnection } from '../config/database.js'
import { first, transaction } from '../services/store.js'
import { hashPassword } from '../utils/crypto.js'
import { email, name, password, parse } from '../utils/validation.js'

let pool
let shell
try {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error()
  const env = parseEnv(readFileSync('.env', 'utf8'))
  const adminEnv = { ...env, ...parseEnv(readFileSync('.env.migration', 'utf8')) }
  const options = { allowAdmin: true }
  if (readDatabaseConfig(adminEnv, options).role !== 'postgres') throw new Error()
  let hidden = false
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!hidden) process.stdout.write(chunk)
      callback()
    },
  })
  shell = createInterface({ input: process.stdin, output, terminal: true })
  shell.on('SIGINT', () => shell.close())
  const adminName = parse(name, await shell.question('Nombre: '))
  const adminEmail = parse(email, await shell.question('Correo: '))
  hidden = true
  process.stdout.write('Contraseña (entrada oculta, mínimo 15 caracteres): ')
  const secret = parse(password, await shell.question(''))
  process.stdout.write('\nConfirma la contraseña: ')
  const confirmation = await shell.question('')
  process.stdout.write('\n')
  if (confirmation !== secret) throw new Error()
  shell.close()
  const hash = await hashPassword(secret)
  pool = createDatabasePool(adminEnv, options)
  await transaction(pool, async (client) => {
    await verifyConnection(client, 'postgres')
    await client.query('SELECT pg_advisory_xact_lock(727102, 1)')
    const existing = await first(client, "SELECT id FROM securevault.users WHERE role = 'admin' AND status = 'active'")
    if (existing) throw new Error()
    const user = await first(client,
      "INSERT INTO securevault.users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin') RETURNING id",
      [adminName, adminEmail, hash])
    await client.query("INSERT INTO securevault.security_events (subject_id, event_type) VALUES ($1, 'role_changed')", [user.id])
  })
  console.log('Administrador inicial creado.')
} catch {
  console.error('No se pudo crear el administrador inicial. Comprueba la credencial de migración, los campos y que aún no exista un administrador activo.')
  process.exitCode = 1
} finally {
  shell?.close()
  await pool?.end()
}
