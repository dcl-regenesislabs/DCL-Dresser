// Run with the local Wrangler server. Reuse a real portrait supplied by the studio.
import assert from 'node:assert/strict'
const id = process.argv[2]
const compact = /^(?:[a-zA-Z]{12}|[a-z]{6})$/.test(id)
if (!compact) assert.match(id, /^v?[0-9a-f]{16}$/)
const origin = process.argv[3] || 'http://127.0.0.1:18927'
const url = origin + (compact ? '/' : process.argv[4] || '/look/') + id
const headers = { 'User-Agent': 'Twitterbot/1.0' }
const response = await fetch(url, {headers})
assert.equal(response.status, 200)
const html = await response.text()
const wide = compact || id.startsWith('v')
const card = wide && !compact ? origin + '/outfit-' + id + '.png' : url + '.png'
assert.ok(html.includes(`name="twitter:card" content="${wide ? 'summary_large_image' : 'summary'}"`))
assert.ok(html.includes(`rel="canonical" href="${url}"`))
assert.ok(html.includes(`name="twitter:image:src" content="${card}"`))
const robots = await fetch(origin + '/robots.txt', {headers})
assert.equal(robots.status, 200)
assert.match(await robots.text(), /Allow: \//)
if (wide) {
  const response = await fetch(card, {headers})
  assert.equal(response.headers.get('content-type'), 'image/png')
  const bytes = Buffer.from(await response.arrayBuffer())
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1200, 630])
}
for (const tag of ['twitter:image','og:image']) assert.ok(html.includes(`"${tag}" content="${card}"`))
const world = 'https://decentraland.org/play/?realm=pepino.dcl.eth'
assert.ok(html.includes('href="' + world + '"'))
assert.ok(html.includes('TRY DCL DRESSER IN DCL'))
assert.ok(html.includes('Copy outfit link'))
assert.ok(html.includes('id="outfit" value="https://wearable-preview.decentraland.org/?'))
const studio = await (await fetch(origin + '/')).text()
assert.ok(studio.includes('Share on X'))
assert.ok(!studio.includes('location.assign('))
const portrait = url + (compact ? '/photo.png' : '.png')
assert.ok(html.includes('data-portrait="' + portrait + '"'))
const image = await fetch(portrait, { headers })
assert.equal(image.headers.get('content-type'), 'image/png')
const bytes = Buffer.from(await image.arrayBuffer())
assert.ok(['1080x1350','1200x630'].includes(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20)))
assert.equal((await fetch(origin + '/look/foo')).status, 404)
if (origin.startsWith('http://127.0.0.1:')) for (const [source, status] of [[origin,400],['https://example.com',403]]) {
  const res = await fetch(origin + '/looks', {method:'POST', headers:{Origin:source}, body:'invalid'})
  assert.equal(res.status, status)
}
console.log('Outfit page, metadata, World, import link, and PNG checks passed.')
