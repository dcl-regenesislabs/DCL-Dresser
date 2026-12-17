import { loadCatalog } from './catalog'
import { setupCity } from './city'
import { setupMirrorCamera } from './mirrorCamera'
import { setupMusic } from './music'
import { setupOutfit } from './outfit'
import { setupSharedLooks } from './sharedLooks'
import { setupStreetLife } from './streetLife'
import { setupUi } from './ui'

export function main(): void {
  setupCity()
  setupMusic()
  setupStreetLife()
  setupOutfit()
  setupSharedLooks()
  setupMirrorCamera()
  setupUi()
  loadCatalog()
}
