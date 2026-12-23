import { copyToClipboard, openExternalUrl } from '~system/RestrictedActions'
import { lookLink, parseLookLink } from './lookLink'
import { itemUrn } from './marketplaceApi'
import { getVisibleLook, wearLook } from './outfit'

export const photoPage = 'https://dcl-dresser.vercel.app/'

let photoMode = false

export function inPhotoMode(): boolean {
  return photoMode
}

export function setPhotoMode(value: boolean): void {
  photoMode = value
}

export let share: { link: string | null; message: string; input: string } | null = null

function visibleLink(): string | null {
  const look = getVisibleLook()
  // Strip individual NFT token IDs before sharing the outfit publicly.
  return look && lookLink({ ...look, items: look.items.map((item) => ({ ...item, urn: itemUrn(item.urn) })) })
}

export function openShare(): void {
  const link = visibleLink()
  share = { link, message: link ? '' : 'No outfit available to share.', input: '' }
}

export const canCopyLink = typeof copyToClipboard === 'function'
export let preparing = false
let studio: { link: string; id: string; until: number } | null = null

async function openStudio(link: string, mode: 'x' | 'copy' | 'preview' = 'x'): Promise<void> {
  if (preparing) return
  const dialog = share
  preparing = true
  try {
    if (!studio || studio.link !== link || studio.until <= Date.now()) {
      const response = await fetch(photoPage + 'studio', {
        method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: link
      })
      if (!response.ok) throw Error('Studio unavailable')
      const id = await response.text()
      if (!/^[a-f0-9]{20}$/.test(id)) throw Error('Invalid studio ID')
      studio = { link, id, until: Date.now() + 540000 }
    }
    if (share !== dialog) {
      if (share) share.message = 'Studio paused. Select Share on X to continue.'
      return
    }
    if (!dialog && visibleLink() !== link) {
      openShare()
      if (share) share.message = 'Your outfit changed. Select Share on X to use this look.'
      return
    }
    const url = photoPage + (mode === 'preview' ? 'v/' : 's/') + studio.id + (mode === 'copy' ? '#copy' : '')
    const result = await openExternalUrl({ url })
    if (!result.success && share === dialog) {
      if (!dialog) openShare()
      if (share) share.message = 'Link not opened. You can try again.'
    }
  } catch {
    if (dialog && !share) return
    if (!share) openShare()
    if (share) share.message = 'Studio unavailable. Try again or copy your outfit link.'
  } finally {
    preparing = false
  }
}

export function postOnX(): void {
  const link = visibleLink()
  if (!link) return openShare()
  void openStudio(link)
}

export function closeShare(): void {
  share = null
}

export async function shareAction(action: 'copy' | 'preview' | 'x'): Promise<void> {
  const dialog = share
  if (!dialog?.link) return
  dialog.message = ''
  try {
    if (action === 'copy' && canCopyLink) {
      await copyToClipboard({ text: dialog.link })
      dialog.message = '3D link copied!'
    } else {
      await openStudio(dialog.link, action)
    }
  } catch {
    dialog.message = action === 'copy' ? 'Copy failed. Open the preview to copy its URL.' : 'Could not open the link.'
  }
}

export function importLook(value: string): void {
  if (!share) return
  const look = parseLookLink(value)
  if (!look) {
    share.message = 'Paste a complete 3D link from DCL Dresser.'
    return
  }
  wearLook(look)
  closeShare()
}
