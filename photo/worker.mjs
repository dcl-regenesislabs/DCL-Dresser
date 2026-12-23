import studio from './index.html'
import draftScript from './draft.browser.js'
import { parseLookLink, xIntent } from '../src/lookLink.ts'

const html = { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
const cached = { 'Cache-Control': 'public, max-age=86400, immutable' }
const missing = () => new Response('Look not found', { status: 404 })

async function save(request, env, origin) {
  if (request.headers.get('Origin') !== origin) return new Response(null, { status: 403 })
  const length = Number(request.headers.get('Content-Length'))
  if (!length || length > 2000000) return new Response(null, { status: 413 })
  const { success } = await env.UPLOADS.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })
  if (!success) return new Response('Try again in a minute', { status: 429 })
  const form = await request.formData().catch(() => null)
  const link = form?.get('look')
  const file = form?.get('image')
  const invalid = () => new Response('Invalid outfit or card', { status: 400 })
  if (typeof link !== 'string' || !parseLookLink(link) || !(file instanceof File) || file.type !== 'image/png') return invalid()
  const bytes = await file.arrayBuffer()
  const header = new DataView(bytes)
  if (bytes.byteLength < 64 || header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a ||
      header.getUint32(12) !== 0x49484452 || header.getUint32(16) !== 1200 || header.getUint32(20) !== 630) return invalid()

  const id = crypto.randomUUID().replaceAll('-', '').slice(0, 16)
  const store = env.CARDS ?? env.LOOKS
  await store.put(id + '.png', bytes)
  await store.put(id, link)
  const url = origin + '/look/' + id
  return Response.json({ url, intent: xIntent(url) }, { status: 201 })
}

function page(url, link) {
  const intent = xIntent(url.startsWith('https://') ? url : '')
  const image = url + '.png'
  const safeLink = link.replaceAll('&', '&amp;')
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Try my look · DCL Dresser</title>
<meta property="og:title" content="Try my look · DCL Dresser">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:description" content="Explore this outfit in 3D and try it on in Decentraland.">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:alt" content="Decentraland avatar wearing the shared outfit">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:description" content="Explore this outfit in 3D and try it on in Decentraland.">
<meta name="twitter:title" content="Try my look · DCL Dresser">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="Decentraland avatar wearing the shared outfit">
<style>
body{background:#100d18;color:white;font:16px/1.5 system-ui;margin:5vh auto;width:min(92%,760px)}
img{width:100%;border-radius:20px}a,button{display:inline-block;background:#eb315d;color:white;font:inherit;font-weight:650;border:none;border-radius:12px;padding:14px 24px;cursor:pointer;text-decoration:none;margin:6px 4px}
button{background:#342a46}p{color:#c9bfd7}input{width:95%}
</style></head>
<body><img src="${image}" alt="Shared DCL Dresser outfit">
<a href="${safeLink}">View in 3D</a><button id="copy">Copy outfit link</button>
<a id="download" href="${image}" download="DCL-Dresser.png">Download PNG</a>
<button id="attach">Copy photo &amp; open X</button>
<span id="manual" hidden><a href="${intent}">Open X</a></span>
<p id="hint" role="status"></p>
<p>To try it on, paste the outfit link into Share → Try on in DCL Dresser.</p>
<input hidden readonly aria-label="Outfit link" value="${safeLink}">
<script>
${draftScript}
const hint = document.querySelector('#hint')
hint.textContent = pasteHint(navigator)
document.querySelector('#attach').onclick = async () => {
  try {
    const photo = fetch('${image}').then(response => {
      if (!response.ok) throw Error()
      return response.blob()
    })
    await copyAndOpenX(photo, '${intent}')
  } catch {
    hint.textContent = 'Clipboard unavailable. Download the PNG and drag it into your X draft.'
    document.querySelector('#manual').hidden = false
  }
}
document.querySelector('#copy').onclick = async function () {
  const field = document.querySelector('input')
  try { await navigator.clipboard.writeText(field.value); this.textContent = 'Copied!' }
  catch { field.hidden = false; field.select() }
}
</script></body></html>`
}

// Preserve existing local R2 cards while the hosted Worker uses Workers KV.
async function readLocal(bucket, key, extension) {
  const object = await bucket.get(key)
  return extension ? object?.body : object?.text()
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url)
    if (pathname === '/looks' && request.method === 'POST') return save(request, env, origin)
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    // A temporary public studio can handle X drafts without rebuilding the scene.
    // The browser carries the outfit fragment through the redirect.
    if (pathname === '/' && origin === 'http://127.0.0.1:18927' &&
        new URL(request.url).searchParams.get('draft') === 'x' &&
        Date.now() < Date.parse(env.PREVIEW_UNTIL) &&
        /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(env.PREVIEW_ORIGIN)) {
      try {
        const check = await fetch(env.PREVIEW_ORIGIN, {
          method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(3000)
        })
        if (check.ok) return new Response(null, { status: 302, headers: {
          Location: env.PREVIEW_ORIGIN + '/?draft=x', 'Cache-Control': 'no-store'
        } })
      } catch {
        // Keep local card generation available while the preview host is offline.
      }
    }
    if (pathname === '/') return new Response(studio.replace('/* draft-script */', () => draftScript), { headers: html })
    const match = pathname.match(/^\/look\/([a-f0-9]{16})(\.png)?$/)
    if (!match) return missing()
    const [, id, extension] = match
    const key = id + (extension || '')
    const data = env.CARDS
      ? await env.CARDS.get(key, extension ? 'stream' : 'text')
      : await readLocal(env.LOOKS, key, extension)
    if (!data) return missing()
    if (extension) return new Response(data, {
      headers: { ...cached, 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff' }
    })
    return new Response(page(origin + pathname, data), { headers: { ...html, 'Cache-Control': 'no-cache' } })
  }
}
