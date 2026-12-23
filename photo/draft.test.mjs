import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const script = readFileSync(new URL('./draft.browser.js', import.meta.url), 'utf8')
const intent = 'https://twitter.com/intent/tweet?text=My%20look&url=https%3A%2F%2Fexample.org%2Flook%2F1'
const photo = new Blob(['test'], { type: 'image/png' })
for (const [platform, shortcut] of [['MacIntel', '⌘V'], ['Win32', 'Ctrl + V'], ['Linux', 'Ctrl + V'], ['iPhone', 'Pegar']]) {
  test(platform, async () => {
    let result
    const { copyAndOpenX } = runInNewContext(script + ';({copyAndOpenX})', {
      URL, setTimeout, clearTimeout, ClipboardItem: class { constructor(data) { this.data = data } },
      location: { assign(url) { result = new URL(url) } }
    })
    const device = { platform, language: 'es-AR', userAgent: platform, clipboard: {
      async write([item]) { assert.equal(item.data['image/png'], photo) }
    }}
    await copyAndOpenX(photo, intent, device)
    const text = result.searchParams.get('text')
    assert.ok(text.startsWith('My look https://example.org/look/1\n\n['))
    assert.ok(text.includes(shortcut))
    assert.ok(text.endsWith('Borrá esta línea antes de publicar.]'))
    result = null
    device.clipboard.write = async () => { throw Error('denied') }
    await assert.rejects(copyAndOpenX(photo, intent, device), /denied/)
    assert.equal(result, null)
  })
}

test('a pending clipboard prompt does not leave the studio stuck or open X later', async () => {
  let opened = false
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  const { copyAndOpenX } = runInNewContext(script + ';({copyAndOpenX})', {
    URL, ClipboardItem: class {}, setTimeout: callback => callback(), clearTimeout() {},
    location: { assign() { opened = true } }
  })
  await assert.rejects(copyAndOpenX(photo, intent, {clipboard: { write: () => pending }}), /timed out/)
  finish()
  await pending
  assert.equal(opened, false)
})
