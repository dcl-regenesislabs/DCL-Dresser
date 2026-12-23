import studio from './index.html'
import draftScript from './draft.browser.js'
import { parseLookLink, xIntent, WORLD_URL } from '../src/lookLink.ts'

const html = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
const missing = () => new Response('Look not found', { status: 404 })

async function pngBytes(file, width, height) {
  if (!(file instanceof File) || file.type !== 'image/png' || file.size < 64) return null
  const bytes = await file.arrayBuffer()
  const header = new DataView(bytes)
  if (header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a ||
      header.getUint32(12) !== 0x49484452 || header.getUint32(16) !== width || header.getUint32(20) !== height) return null
  return bytes
}

async function save(request, env, origin) {
  if (request.headers.get('Origin') !== origin) return new Response(null, { status: 403 })
  const length = Number(request.headers.get('Content-Length'))
  if (!length || length > 2000000) return new Response(null, { status: 413 })
  const { success } = await env.UPLOADS.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })
  if (!success) return new Response('Try again in a minute', { status: 429 })
  const form = await request.formData().catch(() => null)
  const link = form?.get('look')
  const invalid = () => new Response('Invalid outfit or photo', { status: 400 })
  if (typeof link !== 'string' || !parseLookLink(link)) return invalid()
  const portrait = await pngBytes(form.get('image'), 1080, 1350)
  const card = await pngBytes(form.get('card'), 1200, 630)
  if (!portrait || !card) return invalid()

  // Legacy IDs only have one PNG. Prefix new IDs to avoid a storage read for metadata.
  const id = 'v' + crypto.randomUUID().replaceAll('-', '').slice(0, 16)
  const store = env.CARDS ?? env.LOOKS
  await Promise.all([store.put(id + '.png', portrait), store.put(id + '.card.png', card)])
  await store.put(id, link)
  const url = origin + '/look/' + id
  return Response.json({ url, intent: origin.startsWith('https://') ? xIntent(url) : null }, { status: 201 })
}

function page(url = '', link = '') {
  const escape = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  const wide = url.includes('/look/v')
  const image = url + (wide ? '.card.png' : '.png')
  const metadata = url ? `
<meta property="og:title" content="Try my look · DCL Dresser">
<meta property="og:type" content="website">
<meta property="og:url" content="${escape(url)}">
<meta property="og:description" content="Rotate this outfit in 3D and try it on in DCL Dresser.">
<meta property="og:image" content="${escape(image)}">
<meta property="og:image:type" content="image/png">
<meta name="twitter:card" content="${wide ? 'summary_large_image' : 'summary'}">
${wide ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : ''}
<meta name="twitter:title" content="Try my look · DCL Dresser">
<meta name="twitter:description" content="View this outfit in 3D and visit DCL Dresser.">
<meta name="twitter:image" content="${escape(image)}">
<meta name="twitter:image:alt" content="Shared Decentraland outfit">` : ''
  const body = studio
    .replace('<!--metadata-->', () => metadata)
    .replace('/* draft-script */', () => draftScript)
    .replaceAll('__WORLD_URL__', WORLD_URL)
    .replace('__LOOK__', () => escape(link))
    .replace('__INTENT__', () => url.startsWith('https://') ? escape(xIntent(url)) : '')
  return new Response(body, { headers: html })
}

async function readLocal(bucket, key, extension) {
  const object = await bucket.get(key)
  return extension ? object?.body : object?.text()
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url)
    if (pathname === '/looks' && request.method === 'POST') return save(request, env, origin)
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    if (pathname === '/') {
      // Only redirect the Bevy launch route during a configured public test.
      // Browsers preserve the fragment (the look) across this redirect.
      if (origin === 'http://127.0.0.1:18927' && new URL(request.url).searchParams.has('share') &&
          Date.now() < Date.parse(env.PREVIEW_UNTIL) &&
          /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(env.PREVIEW_ORIGIN)) {
        return new Response(null, { status: 302, headers: { Location: env.PREVIEW_ORIGIN + '/', 'Cache-Control': 'no-store' } })
      }
      return page()
    }
    const match = pathname.match(/^\/look\/(v?[a-f0-9]{16})((?:\.card)?\.png)?$/)
    if (!match) return missing()
    const [, id, extension] = match
    const key = id + (extension || '')
    const data = env.CARDS
      ? await env.CARDS.get(key, extension ? 'stream' : 'text')
      : await readLocal(env.LOOKS, key, extension)
    if (!data) return missing()
    if (extension) return new Response(data, { headers: {
      'Cache-Control': 'public, max-age=86400, immutable', 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff'
    } })
    if (!parseLookLink(data)) return missing()
    return page(origin + pathname, data)
  }
}
