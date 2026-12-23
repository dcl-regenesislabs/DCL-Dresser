// Optional live integration check. Never touches production quota keys or Blob.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { redisClient, uploadLimiter, storeOnce } from './usage.mjs'
const client = redisClient()
const prefix = 'test:' + randomUUID() + ':'
const keys = new Set()
async function redis(...args) {
  const start = args[0] === 'EVAL' ? 3 : 1
  const count = start === 3 ? args[2] : 1
  for (let i=start;i<start+count;i++) {
    args[i] = prefix + args[i]
    keys.add(args[i])
  }
  return client(...args)
}
try {
  const attempts = await Promise.all(Array.from({length:6},() => uploadLimiter(redis,'test').limit({key:'photo:test'})))
  assert.equal(attempts.filter(x=>x.success).length,5)
  const list = async () => ({blobs:[{size:799999995}]})
  const writes = []
  const submit = (id,value) => storeOnce(redis,list,async id=>writes.push(id),id,Buffer.from(value))
  const ids = ['Abcdefghijkl','bcdefghijklm']
  const results = await Promise.all(ids.map(id=>submit(id,id.slice(0,4))))
  assert.equal(writes.length,1)
  assert.equal(results.filter(x=>x.status===507).length,1)
  assert.deepEqual(await submit(ids[0],writes[0].slice(0,4)),{id:writes[0]})
  assert.equal(writes.length,1)
  console.log('Shared limit, concurrent budget reservations and deduplication passed.')
} finally {
  if (keys.size) await client('DEL', ...keys)
}
