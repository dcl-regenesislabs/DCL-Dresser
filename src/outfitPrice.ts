// What the worn items cost on the Marketplace, so a whole outfit can be priced and bought
import { executeTask } from '@dcl/sdk/ecs'
import { fetchItemsByUrn, itemUrn } from './marketplaceApi'
import { getLook } from './outfit'
import { CatalogItem } from './types'

const listings = new Map<string, CatalogItem | null>()
const asked = new Set<string>()

/** Asks for the listings of worn Marketplace items not looked up yet. Safe to call every frame. */
function requestListings(urns: string[]): void {
  const fresh = urns.filter((u) => !asked.has(u))
  if (fresh.length === 0) return
  for (const urn of fresh) asked.add(urn)
  executeTask(async () => {
    try {
      const found = await fetchItemsByUrn(fresh)
      for (const item of found) listings.set(itemUrn(item.urn), item)
      for (const urn of fresh) if (!listings.has(urn)) listings.set(urn, null)
    } catch (error) {
      console.error('[outfit] could not load prices', error)
      for (const urn of fresh) asked.delete(urn)
    }
  })
}

export interface OutfitPrice {
  /** Worn items from collections, with their listing once it has loaded */
  items: Array<{ worn: { urn: string; name: string; marketPath?: string }; listing: CatalogItem | null | undefined }>
  /** Items that can be bought right now */
  forSale: CatalogItem[]
  mana: number
  credits: number
  loading: boolean
}

export function outfitPrice(): OutfitPrice {
  const worn = (getLook()?.items ?? []).filter((i) => i.urn.includes(':collections-v2:'))
  requestListings(worn.map((i) => itemUrn(i.urn)))
  const items = worn.map((w) => ({ worn: w, listing: listings.get(itemUrn(w.urn)) }))
  const forSale = items.map((i) => i.listing).filter((l): l is CatalogItem => !!l && l.price !== null && l.price > 0)
  return {
    items,
    forSale,
    mana: forSale.reduce((sum, l) => sum + (l.price ?? 0), 0),
    credits: forSale.reduce((sum, l) => sum + (l.creditPrice ?? 0), 0),
    loading: items.some((i) => i.listing === undefined)
  }
}
