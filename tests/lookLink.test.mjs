// node --experimental-strip-types --test tests/lookLink.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { lookLink, parseLookLink, xIntent } from '../src/lookLink.ts'

const base = 'urn:decentraland:off-chain:base-avatars:'
const look = {
  bodyShape: base + 'BaseFemale',
  skinColor: { r: 1, g: 0.5, b: 0 },
  hairColor: { r: 0, g: 0, b: 0 },
  eyeColor: { r: 0, g: 0, b: 1 },
  items: [
    { urn: 'dcl://base-avatars/eyes_00', name: 'private' },
    { urn: 'urn:decentraland:matic:collections-v2:0x90e5cb2d673699be8f28d339c818a0b60144c494:0', name: 'hat' }
  ]
}

test('viewer and import receive the same outfit', () => {
  const link = lookLink(look)
  const params = new URL(link).searchParams
  assert.deepEqual(params.getAll('urn'), [base + 'eyes_00', look.items[1].urn])
  assert.equal(params.get('skin'), 'ff8000')
  assert.equal(params.get('hair'), '000000')
  assert.equal(params.get('eyes'), '0000ff')
  assert.equal(params.get('bodyShape'), look.bodyShape)
  assert.ok(!link.includes('private'))
  assert.equal(lookLink(parseLookLink(link)), link)
})

test('rejects incomplete, malformed or foreign links and extra preview options', () => {
  const link = lookLink(look)
  for (const invalid of [
    '', link.replace('decentraland.org', 'example.org'), link.replace('BaseFemale', 'unknown'),
    link.replace('ff8000', 'bad'), link + '&url=https://example.org', link + '&eyes=ffffff',
    link + '&urn=invalid', link.split('&urn=')[0], link + 'x'.repeat(8192)
  ]) assert.equal(parseLookLink(invalid), null)
})

test('accepts up to 32 wearables and rejects parameter injection', () => {
  const items = Array.from({ length: 32 }, (_, i) => ({ urn: base + 'item_' + i }))
  const link = lookLink({ ...look, items })
  assert.equal(parseLookLink(link).items.length, 32)
  assert.equal(parseLookLink(link + '&urn=' + base + 'extra'), null)
  assert.equal(lookLink({ ...look, items: [{ urn: base + 'hat&url=example' }] }), null)
})

test('X post invites the reader to the Dresser World and links to the exact 3D outfit', () => {
  const viewer = lookLink(look)
  const draft = new URL(xIntent(viewer))
  const text = draft.searchParams.get('text')
  assert.deepEqual(text.match(/https?:\/\/\S+/g), ['https://decentraland.org/play/?realm=pepino.dcl.eth', viewer])
  assert.doesNotMatch(text, /workers.dev|clipboard|paste|Ctrl|⌘|Borrá|Pegá/i)
  assert.equal(draft.searchParams.has('url'), false)
})

test('compact draft has a single World link and no wearable data', () => {
  const text = new URL(xIntent()).searchParams.get('text')
  assert.deepEqual(text.match(/https?:\/\/\S+/g), ['https://decentraland.org/play/?realm=pepino.dcl.eth'])
  assert.ok(text.length < 110)
})
