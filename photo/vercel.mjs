import { get, put } from '@vercel/blob'
import { pack, unpack } from './outfit-blob.mjs'
import worker from './worker.mjs'

const OUTFITS = {
  async save(id, link, portrait, card) {
    await put('looks/' + id, pack(link, portrait, card), {
      access: 'private', addRandomSuffix: false, contentType: 'application/octet-stream'
    })
  },
  async read(id, extension) {
    const result = await get('looks/' + id, { access: 'private' })
    if (!result) return null
    const bytes = await new Response(result.stream).arrayBuffer()
    return unpack(Buffer.from(bytes), extension)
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
  if (!/^\/(?:looks|outfit-v[0-9a-f]{16}\.png|robots\.txt|(?:look\/|try-)v[0-9a-f]{16}(?:\.card\.png|\.png)?)?$/.test(path)) {
    return res.writeHead(404).end()
  }
  const address = req.headers['x-real-ip'] || 'unknown'
  const request = new Request(origin + path, {
    method: req.method, headers: req.headers,
    ...(req.method === 'POST' ? { body: req, duplex: 'half' } : {})
  })
  const response = await worker.fetch(request, { OUTFITS, UPLOADS: { limit: () => limit(address) } })
  if (response.ok && (path.startsWith('/look/') || path.startsWith('/try-') || path.startsWith('/outfit-'))) {
    res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=86400')
    res.setHeader('Cache-Control', 'public, max-age=300')
  }
  for (const [key, value] of response.headers) {
    if (key !== 'cache-control' || !res.hasHeader(key)) res.setHeader(key, value)
  }
  res.statusCode = response.status
  const bytes = Buffer.from(await response.arrayBuffer())
  res.setHeader('Content-Length', bytes.length)
  res.end(req.method === 'HEAD' ? undefined : bytes)
}
