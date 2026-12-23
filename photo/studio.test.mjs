import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createStudio, readStudio } from './studio.mjs'

const base = 'urn:decentraland:off-chain:base-avatars:'
const look = 'https://wearable-preview.decentraland.org/?disableDefaultWearables=true&bodyShape=' +
  base + 'BaseMale&skin=ffffff&hair=111111&eyes=000000&urn=' + base + 'eyes_00'
const limit = { limit: () => ({ success: true }) }
function request(body) {
  return new Request('https://example.org/studio', {method:'POST', body, headers:{
    'Content-Length': String(body.length), 'Content-Type':'text/plain;charset=UTF-8', Origin:'https://decentraland.org'
  }})
}

test('the permission URL carries only a temporary ID and the cache enforces expiry', async () => {
  const cache = new Map()
  const result = await createStudio(request(look), cache, limit)
  assert.equal(result.status, 201)
  assert.equal(result.headers.get('Access-Control-Allow-Origin'), '*')
  const id = await result.text()
  assert.match(id, /^[a-f0-9]{20}$/)
  assert.equal(await readStudio(cache, id), look)
  cache.get('studio:' + id).expires = Date.now() - 1
  assert.equal(await readStudio(cache, id), '')
  assert.equal(await readStudio(cache, 'missing'), '')
})

test('invalid and rate limited requests never write to the cache', async () => {
  const cache = new Map()
  assert.equal((await createStudio(request('https://example.org'), cache, limit)).status, 400)
  assert.equal((await createStudio(request('a'.repeat(8193)), cache, limit)).status, 413)
  assert.equal((await createStudio(request(look), cache, {limit: () => ({success:false})})).status, 429)
  assert.equal(cache.size, 0)
})
