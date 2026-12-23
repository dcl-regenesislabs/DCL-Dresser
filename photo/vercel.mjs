import { getCache } from '@vercel/functions'
import { randomInt } from 'node:crypto'
import { compressPng } from './compress.mjs'
import { redisClient, storeOnce, uploadLimiter } from './usage.mjs'
import { get, put, list } from '@vercel/blob'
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
const redis = redisClient()
const OUTFITS = {
  newId() {
    return Array.from({length: 12}, () => letters[randomInt(letters.length)]).join('')
  },
  async save(id, link, portrait, card) {
    const image = compressPng(portrait)
    const preview = compressPng(card)
    if (!image || !preview) return {status: 400}
    return storeOnce(redis, list, async (key, bytes) => {
      await put('looks/' + key, bytes, {
        access: 'private', addRandomSuffix: false, contentType: 'application/octet-stream'
      })
      remember(key, bytes)
    }, id, pack(link, image, preview))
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

export default async function handler(req, res) {
  const host = process.env.DRESSER_HOST || process.env.VERCEL_PROJECT_PRODUCTION_URL || 'dcl-dresser.vercel.app'
  if (!req.headers.host || (req.headers.host !== host && req.headers.host !== process.env.VERCEL_URL)) return res.writeHead(400).end()
  const origin = 'https://' + (req.headers.host === host ? host : process.env.VERCEL_URL)
  const url = new URL(req.url, origin)
  const path = url.pathname === '/api' ? url.searchParams.get('resource') || '/' : url.pathname
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return res.writeHead(404).end()
  const address = req.headers['x-real-ip'] || 'unknown'
  const request = new Request(origin + path, {
    method: req.method, headers: req.headers,
    ...(req.method === 'POST' ? { body: req, duplex: 'half' } : {})
  })
  let response
  try {
    response = await worker.fetch(request, {
      OUTFITS, STUDIO: getCache(), CLIENT_IP: address,
      UPLOADS: uploadLimiter(redis, process.env.KV_REST_API_TOKEN)
    })
  } catch {
    // Fail closed on quota or storage outages. Reads never need Redis.
    return res.writeHead(503, {'Cache-Control': 'no-store', 'Retry-After': '60'}).end()
  }
  res.statusCode = response.status
  for (const [key, value] of response.headers) res.setHeader(key, value)
  if (response.ok && path.endsWith('.png')) res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=86400')
  res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()))
}
