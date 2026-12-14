import { loadCatalog } from './catalog'
import { setupMirrorCamera } from './mirrorCamera'
import { setupOutfit } from './outfit'
import { setupSharedLooks } from './sharedLooks'
import { setupUi } from './ui'

export function main(): void {
  setupOutfit()
  setupSharedLooks()
  setupMirrorCamera()
  setupUi()
  loadCatalog()
}
