import { isServer } from '@dcl/sdk/network'
import { loadCatalog } from './catalog'
import { setupCity } from './city'
import { setupEmoteStreet } from './emoteStreet'
import { setupMirrorCamera } from './mirrorCamera'
import { setupMusic } from './music'
import { setupOutfit } from './outfit'
import { setupPhotoPage } from './share'
import { setupSharedLooks } from './sharedLooks'
import { setupSpotlights } from './spotlights'
import { setupStreetLife } from './streetLife'
import { setupUi } from './ui'
// Static, so the contest's components and messages exist before the engine seals
import './vote/shared'
import { setupContest } from './vote/client'
import { setupSquare } from './vote/square'

export async function main(): Promise<void> {
  if (isServer()) {
    const { startServer } = await import('./vote/server')
    await startServer()
    return
  }
  setupCity()
  setupMusic()
  setupContest()
  setupStreetLife()
  setupSquare()
  setupSpotlights()
  setupEmoteStreet()
  setupOutfit()
  setupSharedLooks()
  setupMirrorCamera()
  void setupPhotoPage()
  setupUi()
  loadCatalog()
}
