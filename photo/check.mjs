// Run against a card created in the local studio with node check.mjs <id>.
import assert from 'node:assert/strict'
const id = process.argv[2]
assert.match(id, /^[0-9a-f]{16}$/)
const origin = 'http://127.0.0.1:18927'
const url = origin + '/look/' + id
const headers = { 'User-Agent': 'Twitterbot/1.0' }
const response = await fetch(url, {headers})
assert.equal(response.status, 200)
const html = await response.text()
assert.ok(html.includes('name="twitter:description"'))
assert.ok(html.includes('href="' + url + '.png" download="DCL-Dresser.png"'))
assert.ok(html.includes('name="twitter:card" content="summary_large_image"'))
for (const tag of ['twitter:image','og:image']) assert.ok(html.includes(`"${tag}" content="${url}.png"`))
const image = await fetch(url + '.png', { headers })
assert.equal(image.headers.get('content-type'), 'image/png')
const bytes = Buffer.from(await image.arrayBuffer())
assert.equal(bytes.readUInt32BE(16), 1200)
assert.equal(bytes.readUInt32BE(20), 630)
assert.equal((await fetch(origin + '/look/foo')).status, 404)
for (const [source, status] of [[origin,400],['https://example.com',403]]) {
  const res = await fetch(origin + '/looks', {method:'POST', headers:{Origin:source}, body:'invalid'})
  assert.equal(res.status, status)
}
console.log('Static metadata, PNG size, missing look, invalid upload and origin checks passed.')
