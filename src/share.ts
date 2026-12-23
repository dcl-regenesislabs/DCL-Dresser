import { getRealm } from '~system/Runtime'
import { copyToClipboard, openExternalUrl } from '~system/RestrictedActions'
import { lookLink, parseLookLink, xIntent } from './lookLink'
import { itemUrn } from './marketplaceApi'
import { getVisibleLook, wearLook } from './outfit'

// Set to the HTTPS origin of the photo Worker once it is hosted.
export let photoPage = ''

export async function setupPhotoPage(): Promise<void> {
  if (photoPage) return
  try {
    const { realmInfo } = await getRealm({})
    if (realmInfo?.isPreview || realmInfo?.realmName === 'LocalPreview') {
      photoPage = 'http://127.0.0.1:18927/'
    }
  } catch {
    // The public 3D link still works if the realm is unavailable.
  }
}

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

// Open the browser directly from the user gesture. Only X can publish the draft.
export async function postOnX(): Promise<void> {
  const link = visibleLink()
  if (!link) return openShare()
  const url = photoPage ? photoPage + '?draft=x#' + link : xIntent(link)
  try {
    if ((await openExternalUrl({ url })).success) return
  } catch {
    // Keep the manual sharing options available if the client blocks the URL.
  }
  share = { link, message: 'Could not open X. Try copying the 3D link.', input: '' }
}

export function closeShare(): void {
  share = null
}

export async function shareAction(action: 'copy' | 'preview' | 'x'): Promise<void> {
  const dialog = share
  if (!dialog?.link) return
  dialog.message = ''
  try {
    if (action === 'copy') {
      await copyToClipboard({ text: dialog.link })
      dialog.message = '3D link copied!'
    } else {
      const url = action === 'preview' ? dialog.link : photoPage ? photoPage + '#' + dialog.link : xIntent(dialog.link)
      const result = await openExternalUrl({ url })
      if (!result.success) dialog.message = 'Link not opened. Try copying it instead.'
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
