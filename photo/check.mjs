// Run with the local Wrangler server. Reuse a real portrait supplied by the studio.
import assert from 'node:assert/strict'
const id = process.argv[2]
assert.match(id, /^[0-9a-f]{16}$/)
const origin = 'http://127.0.0.1:18927'
const url = origin + '/look/' + id
const headers = { 'User-Agent': 'Twitterbot/1.0' }
const response = await fetch(url, {headers})
assert.equal(response.status, 200)
const html = await response.text()
assert.ok(html.includes('name="twitter:card" content="summary"'))
for (const tag of ['twitter:image','og:image']) assert.ok(html.includes(`"${tag}" content="${url}.png"`))
const world = 'https://decentraland.org/play/?realm=pepino.dcl.eth'
assert.ok(html.includes('href="' + world + '"'))
assert.ok(html.includes('TRY DCL DRESSER IN DCL'))
assert.ok(html.includes('Copy outfit link'))
assert.ok(html.includes('id="outfit" value="https://wearable-preview.decentraland.org/?'))
const studio = await (await fetch(origin + '/')).text()
assert.ok(studio.includes('Copy &amp; post on X'))
assert.ok(!studio.includes('location.assign('))
const image = await fetch(url + '.png', { headers })
assert.equal(image.headers.get('content-type'), 'image/png')
const bytes = Buffer.from(await image.arrayBuffer())
assert.ok(['1080x1350','1200x630'].includes(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20)))
assert.equal((await fetch(origin + '/look/foo')).status, 404)
for (const [source, status] of [[origin,400],['https://example.com',403]]) {
  const res = await fetch(origin + '/looks', {method:'POST', headers:{Origin:source}, body:'invalid'})
  assert.equal(res.status, status)
}
console.log('Outfit page, metadata, World, import link, PNG and invalid upload checks passed.')
