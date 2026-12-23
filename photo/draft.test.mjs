import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { xIntent } from '../src/lookLink.ts'

const script = readFileSync(new URL('./draft.browser.js', import.meta.url), 'utf8')
const intent = xIntent('https://wearable-preview.decentraland.org/?urn=a&urn=b')
const photo = new Blob(['test'], { type: 'image/png' })
for (const [platform, shortcut] of [['MacIntel', '⌘V'], ['Win32', 'Ctrl+V'], ['Linux', 'Ctrl+V'], ['iPhone', 'touch and hold']]) {
  test(platform + ' adds a removable English hint after copying', async () => {
    const opened = []
    const { copyAndOpenX, pasteHint } = runInNewContext(script + ';({copyAndOpenX,pasteHint})', {
      URL, setTimeout, clearTimeout, ClipboardItem: class { constructor(data) { this.data = data } },
      window: { open(...args) { opened.push(args) } }
    })
    const device = { platform, language: 'es-AR', userAgent: platform, clipboard: {
      async write([item]) { assert.equal(item.data['image/png'], photo) }
    }}
    assert.ok(pasteHint(device).includes(shortcut))
    await copyAndOpenX(photo, intent, device)
    assert.equal(opened.length, 1)
    assert.deepEqual(opened[0].slice(1), ['_blank', 'noopener,noreferrer'])
    const text = new URL(opened[0][0]).searchParams.get('text')
    assert.ok(text.startsWith('[Paste photo here ('))
    assert.ok(text.split('\n')[0].includes(shortcut))
    assert.ok(text.endsWith('\n\n' + new URL(intent).searchParams.get('text')))
    device.clipboard.write = async () => { throw Error('denied') }
    await assert.rejects(copyAndOpenX(photo, intent, device), /denied/)
    assert.equal(opened.length, 1)
  })
}

test('a pending clipboard prompt does not leave the studio stuck or open X later', async () => {
  let opened = false
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  const { copyAndOpenX } = runInNewContext(script + ';({copyAndOpenX})', {
    ClipboardItem: class {}, setTimeout: callback => callback(), clearTimeout() {},
    window: { open() { opened = true } }
  })
  await assert.rejects(copyAndOpenX(photo, intent, {clipboard: { write: () => pending }}), /timed out/)
  finish()
  await pending
  assert.equal(opened, false)
})
