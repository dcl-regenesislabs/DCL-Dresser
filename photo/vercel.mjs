import { getCache } from '@vercel/functions'
import { randomInt } from 'node:crypto'
import { get, put } from '@vercel/blob'
import { pack, unpack } from './outfit-blob.mjs'
import worker from './worker.mjs'

// Serve the first preview directly if X reaches the same warm instance as the upload.
// Blob remains authoritative on every other instance and after eviction.
const recent = new Map()
function remember(id, bytes) {
  recent.set(id, bytes)
  if (recent.size > 8) recent.delete(recent.keys().next().value)
}
const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
const OUTFITS = {
  newId() {
    return Array.from({length: 12}, () => letters[randomInt(letters.length)]).join('')
  },
  async save(id, link, portrait, card) {
    const bytes = pack(link, portrait, card)
    await put('looks/' + id, bytes, {
      access: 'private', addRandomSuffix: false, contentType: 'application/octet-stream'
    })
    remember(id, bytes)
  },
  async read(id, extension) {
    if (recent.has(id)) return unpack(recent.get(id), extension)
    const result = await get('looks/' + id, { access: 'private', useCache: false })
    if (!result) return null
    const bytes = await new Response(result.stream).arrayBuffer()
    remember(id, Buffer.from(bytes))
    return unpack(recent.get(id), extension)
  }
}

// Best-effort per-instance limit for the preview. No user addresses are persisted.
const hits = new Map()
let minute = 0
function limit(address) {
  const current = Math.floor(Date.now() / 60000)
  if (current !== minute) {
    hits.clear()
    minute = current
  }
  const count = (hits.get(address) || 0) + 1
  hits.set(address, count)
  return { success: count <= 6 }
}

export default async function handler(req, res) {
  const host = req.headers.host
  if (!/^[a-z0-9-]+\.vercel\.app$/.test(host)) return res.writeHead(400).end()
  const origin = 'https://' + host
  const url = new URL(req.url, origin)
  const path = url.pathname === '/api' ? url.searchParams.get('resource') || '/' : url.pathname
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return res.writeHead(404).end()
  const address = req.headers['x-real-ip'] || 'unknown'
  const request = new Request(origin + path, {
    method: req.method, headers: req.headers,
    ...(req.method === 'POST' ? { body: req, duplex: 'half' } : {})
  })
  const response = await worker.fetch(request, { OUTFITS, STUDIO: getCache(),
    UPLOADS: { limit: ({key}) => limit((key.startsWith('studio:') ? 'studio:' : 'photo:') + address) } })
  res.statusCode = response.status
  for (const [key, value] of response.headers) res.setHeader(key, value)
  if (response.ok && path.endsWith('.png')) res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=86400')
  res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()))
}
