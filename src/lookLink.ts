import type { Look, RGB } from './types'

const preview = 'https://wearable-preview.decentraland.org/?'
const base = 'urn:decentraland:off-chain:base-avatars:'
const maxLength = 8192

function hex(color: RGB): string {
  return [color.r, color.g, color.b]
    .map((n) => ('0' + Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16)).slice(-2))
    .join('')
}

function rgb(value: string): RGB {
  const channel = (offset: number) => parseInt(value.slice(offset, offset + 2), 16) / 255
  return { r: channel(0), g: channel(2), b: channel(4) }
}

// Keep colons readable in these long links. The preview reads one urn per wearable.
export function lookLink(look: Look): string | null {
  const params = [
    'disableDefaultWearables=true',
    'bodyShape=' + look.bodyShape,
    'skin=' + hex(look.skinColor),
    'hair=' + hex(look.hairColor),
    'eyes=' + hex(look.eyeColor)
  ]
  for (const item of look.items) {
    const urn = item.urn.replace(/^dcl:\/\/base-avatars\//, base)
    if (!validUrn(urn)) return null
    params.push('urn=' + urn)
  }
  const link = preview + params.join('&')
  return link.length <= maxLength && validBody(look.bodyShape) && look.items.length > 0 && look.items.length <= 32 ? link : null
}

function validBody(value: string): boolean {
  return value === base + 'BaseMale' || value === base + 'BaseFemale'
}

function validUrn(value: string): boolean {
  return value.length < 250 && /^urn:decentraland:[a-z0-9_-]+:[a-z0-9_-]+:[a-z0-9_.:-]+$/i.test(value)
}

// Only accept Dresser links. Never open pasted URLs or fetch user-provided endpoints.
export function parseLookLink(input: string): Look | null {
  const link = input.trim()
  if (!link.startsWith(preview) || link.length > maxLength) return null
  const fields = new Map<string, string>()
  const items: Look['items'] = []
  for (const pair of link.slice(preview.length).split('&')) {
    const [key, value, extra] = pair.split('=')
    if (!value || extra !== undefined) return null
    if (key === 'urn') {
      if (!validUrn(value) || items.length >= 32) return null
      items.push({ urn: value, name: value.split(':').pop() || value })
    } else {
      if (fields.has(key)) return null
      fields.set(key, value)
    }
  }
  const bodyShape = fields.get('bodyShape') || ''
  const [skin, hair, eyes] = ['skin', 'hair', 'eyes'].map((key) => fields.get(key) || '')
  if (!items.length || fields.size !== 5 || fields.get('disableDefaultWearables') !== 'true' || !validBody(bodyShape)) return null
  if (![skin, hair, eyes].every((value) => /^[0-9a-f]{6}$/i.test(value))) return null
  return { items, bodyShape, skinColor: rgb(skin), hairColor: rgb(hair), eyeColor: rgb(eyes) }
}

export const WORLD_URL = 'https://decentraland.org/play/?realm=pepino.dcl.eth'
export const POST_TEXT = 'My DCL Dresser look ✨ #Decentraland'

export function xIntent(viewer?: string): string {
  const lines = [POST_TEXT, 'Play: ' + WORLD_URL]
  if (viewer) lines.push('3D: ' + viewer)
  const text = lines.join('\n')
  return 'https://x.com/intent/tweet?text=' + encodeURIComponent(text)
}
