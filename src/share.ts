// Photo mode and sharing. Scenes cannot take screenshots, so photo mode hides the editor and
// the player takes the picture with the Explorer's own camera. Sharing opens a prefilled post.
import { openExternalUrl } from '~system/RestrictedActions'
import { getLook } from './outfit'

let photoMode = false

export function inPhotoMode(): boolean {
  return photoMode
}

export function setPhotoMode(value: boolean): void {
  photoMode = value
}

/** The text of a post about the current outfit, within the 280 character limit */
export function shareText(): string {
  const worn = (getLook()?.items ?? []).filter((i) => i.marketPath && i.name)
  const names = worn.slice(0, 3).map((i) => i.name)
  const more = worn.length > names.length ? ` +${worn.length - names.length} more` : ''
  const wearing = names.length > 0 ? ` Wearing ${names.join(', ')}${more}.` : ''
  return `Trying on looks in DCL Dresser, inside Decentraland.${wearing} #Decentraland #DCLDresser`
}

export function shareOnX(): void {
  const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText())}`
  openExternalUrl({ url }).catch((error) => console.error('[share] could not open the link', error))
}
