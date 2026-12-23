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
assert.ok(html.includes('name="twitter:card" content="summary"'))
for (const tag of ['twitter:image','og:image']) assert.ok(html.includes(`"${tag}" content="${url}.png"`))
const world = 'https://decentraland.org/play/?realm=pepino.dcl.eth'
assert.ok(html.includes('href="' + world + '"'))
const studio = await (await fetch(origin + '/?draft=x')).text()
assert.ok(studio.includes('href="' + world + '"'))
assert.ok(!studio.includes('location.replace(') && !studio.includes('location.assign('))
const draft = new URL(studio.match(/href="(https:\/\/x.com\/intent\/tweet[^"]+)"/)[1])
assert.ok(draft.searchParams.get('text').includes(world))
assert.ok(draft.searchParams.get('text').endsWith('__VIEWER_URL__'))
const cardDraft = new URL(html.match(/href="(https:\/\/x.com\/intent\/tweet[^"]+)"/)[1])
const viewer = html.match(/href="(https:\/\/wearable-preview[^"]+)"/)[1].replaceAll('&amp;', '&')
assert.ok(cardDraft.searchParams.get('text').endsWith(viewer))
assert.ok(cardDraft.searchParams.get('text').includes(world))
assert.doesNotMatch(draft.href, /workers.dev|127.0.0.1|wearable-preview/)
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
