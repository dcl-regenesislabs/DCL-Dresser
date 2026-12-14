import { CatalogItem, WearableCategory, Worn } from './types'

const CATALOG_URL = 'https://marketplace-api.decentraland.org/v2/catalog'
const PEER = 'https://peer.decentraland.org/lambdas/collections'

export const MARKETPLACE_WEB = 'https://decentraland.org/marketplace'

export type SortOption = 'newest' | 'cheapest' | 'recently_sold'

export interface CatalogQuery {
  category: WearableCategory
  page: number
  pageSize: number
  search: string
  sort: SortOption
  onSaleOnly: boolean
}

export function thumbnailUrl(urn: string): string {
  // The peer endpoint expects the raw URN, not percent-encoded.
  return `${PEER}/contents/${urn}/thumbnail`
}

/** Owned NFTs carry a token id after the item URN. Metadata is keyed by the item URN. */
export function itemUrn(urn: string): string {
  const parts = urn.split(':')
  if (parts[3] === 'collections-v2' && parts.length > 6) return parts.slice(0, 6).join(':')
  return urn
}

/** Prices come in wei. Items that are not listed report a huge placeholder number. */
function toMana(wei: string | undefined, isOnSale: boolean): number | null {
  if (!isOnSale || wei === undefined) return null
  const mana = Number(wei) / 1e18
  return mana < 1e15 ? mana : null
}

export async function fetchCatalog(query: CatalogQuery): Promise<{ items: CatalogItem[]; total: number }> {
  let url =
    `${CATALOG_URL}?category=wearable&wearableCategory=${query.category}` +
    `&first=${query.pageSize}&skip=${query.page * query.pageSize}&sortBy=${query.sort}`
  if (query.search) url += `&search=${encodeURIComponent(query.search)}`
  // Sorting by price only makes sense for items that have one
  if (query.onSaleOnly || query.sort === 'cheapest') url += '&isOnSale=true'

  const response = await fetch(url)
  if (!response.ok) throw new Error(`Marketplace returned HTTP ${response.status}`)
  const json = await response.json()

  const items: CatalogItem[] = (json.data ?? []).map((raw: any) => ({
    urn: raw.urn,
    name: raw.name ?? 'Unknown',
    category: raw.data?.wearable?.category ?? query.category,
    marketPath: raw.url,
    thumbnail: raw.thumbnail ?? thumbnailUrl(raw.urn),
    rarity: raw.rarity ?? 'common',
    price: toMana(raw.minPrice ?? raw.price, !!raw.isOnSale),
    bodyShapes: raw.data?.wearable?.bodyShapes ?? []
  }))

  return { items, total: json.total ?? items.length }
}

type Meta = { name: string; category: string }
const metadataCache = new Map<string, Meta>()
/** One request per URN, shared by everyone asking for it, including URNs that turn out to be unknown */
const requests = new Map<string, Promise<void>>()

async function loadMetadata(urns: string[]): Promise<void> {
  try {
    const response = await fetch(`${PEER}/wearables?${urns.map((u) => `wearableId=${u}`).join('&')}`)
    const json = await response.json()
    for (const w of json.wearables ?? []) {
      const english = w.i18n?.find((t: any) => t.code === 'en')?.text
      metadataCache.set(String(w.id).toLowerCase(), { name: english ?? w.name, category: w.data?.category })
    }
  } catch (error) {
    console.error('[catalog] could not load wearable details', error)
    for (const urn of urns) requests.delete(urn.toLowerCase())
  }
}

/** Fills in names and categories for wearables we only know by URN. */
export async function describeWearables(items: Worn[]): Promise<void> {
  const urns = items.map((i) => itemUrn(i.urn))
  const unrequested = urns.filter((urn) => !requests.has(urn.toLowerCase()))

  if (unrequested.length > 0) {
    const request = loadMetadata(unrequested)
    for (const urn of unrequested) requests.set(urn.toLowerCase(), request)
  }
  await Promise.all(urns.map((urn) => requests.get(urn.toLowerCase())))

  for (const item of items) {
    const meta = metadataCache.get(itemUrn(item.urn).toLowerCase())
    if (!meta) continue
    item.name = meta.name
    item.category = meta.category
  }
}
