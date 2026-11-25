export async function transaction(pool, task) {
  const client = await pool.connect()
  let discard = false
  try {
    await client.query('BEGIN')
    const result = await task(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try { await client.query('ROLLBACK') } catch { discard = true }
    throw error
  } finally {
    client.release(discard)
  }
}

export async function setContext(client, key, value) {
  await client.query('SELECT set_config($1, $2, true)', ['securevault.' + key, value])
}

export async function first(client, sql, values) {
  return (await client.query(sql, values)).rows[0]
}
