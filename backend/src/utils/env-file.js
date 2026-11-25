import { chmodSync, lstatSync, renameSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

export function updateLocalEnv(original, updates, path = '.env') {
  if (!lstatSync(path).isFile() || readFileSync(path, 'utf8') !== original) throw new Error('unsafe_env_file')
  const pending = new Map(Object.entries(updates))
  const lines = original.split(/\r?\n/).map((line) => {
    const key = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z_0-9]*)\s*=/)?.[1]
    if (!Object.hasOwn(updates, key ?? '')) return line
    pending.delete(key)
    return key + '=' + JSON.stringify(updates[key])
  })
  for (const [key, value] of pending) lines.push(key + '=' + JSON.stringify(value))
  const temporary = path + '.tmp-' + randomUUID()
  try {
    writeFileSync(temporary, lines.join('\n').trimEnd() + '\n', { mode: 0o600, flag: 'wx' })
    chmodSync(temporary, 0o600)
    renameSync(temporary, path)
  } catch (error) {
    try { unlinkSync(temporary) } catch { /* Preserve the original error. */ }
    throw error
  }
}
