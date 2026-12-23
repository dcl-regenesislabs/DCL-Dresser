import parserScript from './parser.browser.js'
import { createStudio, readStudio } from './studio.mjs'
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

async function save(request, env, origin, address) {
  if (request.headers.get('Origin') !== origin) return new Response(null, { status: 403 })
  const length = Number(request.headers.get('Content-Length'))
  if (!length || length > 2000000) return new Response(null, { status: 413 })
  const { success } = await env.UPLOADS.limit({ key: 'photo:' + address })
  if (!success) return new Response('Try again in a minute', { status: 429 })
  const form = await request.formData().catch(() => null)
  const link = form?.get('look')
  const invalid = () => new Response('Invalid outfit or photo', { status: 400 })
  if (typeof link !== 'string' || !parseLookLink(link)) return invalid()
  const portrait = await pngBytes(form.get('image'), 1080, 1350)
  const card = await pngBytes(form.get('card'), 1200, 630)
  if (!portrait || !card) return invalid()

  // Legacy IDs only have one PNG. Prefix new IDs to avoid a storage read for metadata.
  let id = env.OUTFITS ? env.OUTFITS.newId() : 'v' + crypto.randomUUID().replaceAll('-', '').slice(0, 16)
  if (env.OUTFITS) {
    const result = await env.OUTFITS.save(id, link, portrait, card)
    if (result.status) return new Response(null, {status: result.status})
    id = result.id
  } else {
    const store = env.CARDS ?? env.LOOKS
    await Promise.all([store.put(id + '.png', portrait), store.put(id + '.card.png', card)])
    await store.put(id, link)
  }
  const url = origin + (env.OUTFITS ? '/' : '/look/') + id
  return Response.json({ url, intent: origin.startsWith('https://') ? xIntent(url) : null }, { status: 201 })
}

function page(url = '', link = '') {
  const escape = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  const compact = url && /^\/(?:[a-zA-Z]{12}|[a-z]{6})$/.test(new URL(url).pathname)
  const wide = compact || url.includes('/look/v') || url.includes('/try-v')
  const image = wide && !compact ? url.replace(/\/(look\/|try-)/, '/outfit-') + '.png' : url + '.png'
  const cardTags = url ? `
<meta name="twitter:card" content="${wide ? 'summary_large_image' : 'summary'}">
<meta name="twitter:image:src" content="${escape(image)}">
<link rel="canonical" href="${escape(url)}">` : ''
  const metadata = url ? `
<meta property="og:title" content="Try my look · DCL Dresser">
<meta property="og:type" content="website">
<meta property="og:url" content="${escape(url)}">
<meta property="og:description" content="Rotate this outfit in 3D and try it on in DCL Dresser.">
<meta property="og:image" content="${escape(image)}">
<meta property="og:image:type" content="image/png">
${wide ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : ''}
<meta name="twitter:title" content="Try my look · DCL Dresser">
<meta name="twitter:description" content="View this outfit in 3D and visit DCL Dresser.">
<meta name="twitter:image" content="${escape(image)}">
<meta name="twitter:image:alt" content="Shared Decentraland outfit">` : ''
  const body = studio
    .replace('<!--card-tags-->', () => cardTags)
    .replace('<!--metadata-->', () => metadata)
    .replace('/* look-parser */', () => parserScript)
    .replace('/* draft-script */', () => draftScript)
    .replaceAll('__WORLD_URL__', WORLD_URL)
    .replace('__PORTRAIT__', () => escape(url + (compact ? '/photo.png' : '.png')))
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
    // Vercel passes its trusted proxy address. Cloudflare provides one on the request.
    const address = env.CLIENT_IP || request.headers.get('CF-Connecting-IP') || 'local'
    if (pathname === '/studio') return createStudio(request, env.STUDIO, env.UPLOADS, address)
    if (pathname === '/looks' && request.method === 'POST') return save(request, env, origin, address)
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    if (pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n')
    if (pathname === '/') {
      // Older Bevy tabs still launch the local /?share route with a look fragment.
      if (origin === 'http://127.0.0.1:18927' && new URL(request.url).searchParams.has('share')) {
        return new Response(null, { status: 302, headers: {
          Location: 'https://dcl-dresser.vercel.app/', 'Cache-Control': 'no-store'
        } })
      }
      return page()
    }
    const session = pathname.match(/^\/(s|v)\/([a-f0-9]{20})$/)
    if (session) {
      const link = await readStudio(env.STUDIO, session[2])
      if (link && session[1] === 'v') return new Response(null, {status: 302, headers: {...html, Location: link}})
      return page('', link)
    }
    const compact = pathname.match(/^\/((?:[a-zA-Z]{12}|[a-z]{6}))(\.png|\/photo\.png)?$/)
    const card = pathname.match(/^\/outfit-(v[a-f0-9]{16})\.png$/)
    const legacy = pathname.match(/^\/(?:look\/|try-)(v?[a-f0-9]{16})((?:\.card)?\.png)?$/)
    if (!compact && !card && !legacy) return missing()
    const [, id, suffix] = compact || card || legacy
    let extension = suffix
    if (card || (compact && suffix === '.png')) extension = '.card.png'
    if (suffix === '/photo.png') extension = '.png'
    const key = id + (extension || '')
    const data = env.OUTFITS ? await env.OUTFITS.read(id, extension) : env.CARDS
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
