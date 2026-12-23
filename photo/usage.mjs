import { createHash, createHmac } from 'node:crypto'

const bytesKey = 'dresser:bytes'
const byteLimit = 800_000_000
const writeLimit = 1500

// A single Redis operation serializes each decision across all function instances.
const rate = `
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then redis.call('EXPIRE', KEYS[1], 60) end
return hits
`
const reserve = `
local existing = redis.call('GET', KEYS[2])
if existing then return existing end
local used = redis.call('GET', KEYS[1])
if not used then return 'uninitialized' end
if tonumber(used) + tonumber(ARGV[1]) > tonumber(ARGV[2]) then return 'full' end
redis.call('ZREMRANGEBYSCORE', KEYS[3], '-inf', ARGV[3])
if redis.call('ZCARD', KEYS[3]) >= tonumber(ARGV[4]) then return 'full' end
redis.call('ZADD', KEYS[3], ARGV[5], ARGV[6])
redis.call('INCRBY', KEYS[1], ARGV[1])
redis.call('SET', KEYS[2], 'pending', 'EX', 120)
return 'reserved'
`

export function redisClient(env = process.env) {
  const url = env.KV_REST_API_URL
  const token = env.KV_REST_API_TOKEN
  return async (...command) => {
    if (!url || !token) throw Error('Missing shared quota configuration')
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(4000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(command)
    })
    if (!response.ok) throw Error('Quota service unavailable')
    const data = await response.json()
    if (data.error || !Object.hasOwn(data, 'result')) throw Error('Quota command failed')
    return data.result
  }
}

export function uploadLimiter(redis, secret) {
  return {
    async limit({key}) {
      const hash = createHmac('sha256', secret).update(key).digest('hex')
      const hits = await redis('EVAL', rate, 1, 'dresser:rate:' + hash)
      if (!Number.isInteger(hits) || hits < 1) throw Error('Bad counter')
      return {success: hits <= 5}
    }
  }
}

export async function storeOnce(redis, list, write, id, bytes) {
  const digest = createHash('sha256').update(bytes).digest('hex')
  const key = 'dresser:look:' + digest
  const now = Date.now()
  const claim = () => redis('EVAL', reserve, 3, bytesKey, key, 'dresser:writes',
    bytes.length, byteLimit, now - 30 * 86400000, writeLimit, now, id)
  let result = await claim()
  if (result === 'uninitialized') {
    // Seed once from existing Blob data. Concurrent cold starts cannot reset the counter.
    let total = 0, cursor
    do {
      const page = await list({cursor, limit: 1000})
      for (const blob of page.blobs) total += blob.size
      cursor = page.hasMore ? page.cursor : undefined
      if (page.hasMore && !cursor) throw Error('Incomplete Blob listing')
    } while (cursor)
    await redis('SET', bytesKey, total, 'NX')
    result = await claim()
  }
  if (result === 'full') return {status: 507}
  if (result === 'pending') return {status: 409}
  if (result !== 'reserved') {
    if (!/^[a-zA-Z]{12}$/.test(result)) throw Error('Invalid quota response')
    return {id: result}
  }
  // Keep reservations on ambiguous failures. Overcounting is safer than freeing
  // space for a write that actually made it to Blob.
  await write(id, bytes)
  await redis('SET', key, id)
  return {id}
}
