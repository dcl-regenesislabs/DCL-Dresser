import { parseLookLink } from '../src/lookLink.ts'

const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }
const ttl = 600

// Only accept Dresser data. The scene builds the destination URL itself.
export async function createStudio(request, cache, uploads) {
  const reply = (status, body = '') => new Response(body, {status, headers})
  if (request.method === 'OPTIONS') return new Response(null, {headers: {
    ...headers, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type'
  }})
  if (request.method !== 'POST') return reply(405)
  if (!cache) return reply(503)
  if (!/^text\/plain(;|$)/i.test(request.headers.get('Content-Type') || '')) return reply(415)
  const length = Number(request.headers.get('Content-Length'))
  if (!length || length > 8192) return reply(413)
  if (!(await uploads.limit({key: 'studio:' + (request.headers.get('CF-Connecting-IP') || 'local')})).success) return reply(429)
  const link = (await request.text()).trim()
  if (!parseLookLink(link)) return reply(400)
  const id = crypto.randomUUID().replaceAll('-', '').slice(0, 20)
  await cache.set('studio:' + id, {link, expires: Date.now() + ttl * 1000}, {ttl})
  return reply(201, id)
}

export async function readStudio(cache, id) {
  const data = await cache?.get('studio:' + id)
  return data?.expires > Date.now() && typeof data.link === 'string' && parseLookLink(data.link) ? data.link : ''
}
