import test from 'node:test'
import assert from 'node:assert/strict'
import {pack, unpack} from './outfit-blob.mjs'

test('one storage object preserves both PNGs and the exact import link', () => {
  const link = 'https://wearable-preview.decentraland.org/?urn=test&urn=second'
  const portrait = new Uint8Array([0, 255, 1, 2])
  const card = new Uint8Array([19, 0, 195])
  const bytes = pack(link, portrait.buffer, card.buffer)
  assert.equal(unpack(bytes), link)
  assert.deepEqual(unpack(bytes, '.png'), Buffer.from(portrait))
  assert.deepEqual(unpack(bytes, '.card.png'), Buffer.from(card))
  assert.throws(() => unpack(bytes.subarray(0, -3)))
})
