import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const script = html.slice(html.indexOf('async function verifyPreview'), html.indexOf('async function saveLook'))
const origin = 'https://example.org'
const url = origin + '/test'
function verify(fetch, image = url + '.png') {
  const DOMParser = class {
    parseFromString() {
      return { querySelector: () => ({content: image}) }
    }
  }
  return runInNewContext(script + ';verifyPreview', {
    DOMParser, location: {origin}, URL, fetch, setTimeout: callback => callback()
  })(url)
}

test('a transient 404 is retried before the image is used', async () => {
  const requests = []
  await verify(async path => {
    requests.push(path)
    if (requests.length === 1) return new Response(null, {status: 404})
    if (path === url) return new Response('html')
    return new Response(Buffer.from('89504e470d0a1a0a' + '00'.repeat(16), 'hex'), {headers: {'Content-Type': 'image/png'}})
  })
  assert.deepEqual(requests, [url, url, url + '.png'])
})

test('broken images and unrelated origins do not pass the preview check', async () => {
  await assert.rejects(verify(async () => new Response('bad', {headers:{'Content-Type':'image/png'}})), /Preview unavailable/)
  await assert.rejects(verify(async path => {
    assert.equal(path, url)
    return new Response('html')
  }, 'https://example.net/image.png'), /Preview unavailable/)
})
