// A random outfit from popular Marketplace items that fit the player's body
import { executeTask } from '@dcl/sdk/ecs'
import { fetchCatalog } from './marketplaceApi'
import { BODY_MALE, getLook, wearLook } from './outfit'
import { Look } from './types'

/** Always tried, then each optional one with a one in two chance */
const MAIN = ['upper_body', 'lower_body', 'feet', 'hair']
const EXTRA = ['hat', 'eyewear', 'mask']

export let rolling = false

export function randomLook(): void {
  const look = getLook()
  if (!look || rolling) return
  rolling = true
  const shape = look.bodyShape === BODY_MALE ? 'BaseMale' : 'BaseFemale'
  const categories = [...MAIN, ...EXTRA.filter(() => Math.random() < 0.5)]
  executeTask(async () => {
    try {
      const picks = await Promise.all(
        categories.map(async (category) => {
          const page = Math.floor(Math.random() * 5)
          const { items } = await fetchCatalog({ kind: 'wearable', category, page, pageSize: 30, sort: 'recently_sold', onSaleOnly: true })
          const fitting = items.filter((i) => i.bodyShapes.length === 0 || i.bodyShapes.includes(shape))
          return fitting[Math.floor(Math.random() * fitting.length)]
        })
      )
      const next: Look = { ...look, items: look.items.filter((i) => i.category !== 'skin' && (!i.category || !categories.includes(i.category))) }
      // Keep what the player wears in slots the dice did not touch, such as their face
      for (const item of picks) {
        if (item) next.items.push({ urn: item.urn, name: item.name, category: item.category, marketPath: item.marketPath })
      }
      if (next.items.length > 0) wearLook(next)
    } catch (error) {
      console.error('[random] could not build a look', error)
    }
    rolling = false
  })
}
