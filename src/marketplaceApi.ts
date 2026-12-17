import { executeTask } from '@dcl/sdk/ecs'
import { CatalogItem, Look, RGB, Worn } from './types'

const API = 'https://marketplace-api.decentraland.org'
const CATALOG_URL = `${API}/v2/catalog`
const CONTENT = 'https://peer.decentraland.org/content'
const LAMBDAS = 'https://peer.decentraland.org/lambdas'
const PEER = 'https://peer.decentraland.org/lambdas/collections'

export const MARKETPLACE_WEB = 'https://decentraland.org/marketplace'

export type SortOption = 'newest' | 'cheapest' | 'recently_sold' | 'recently_listed'

/** Give a kind to browse the whole Marketplace, or a creator or collection to list theirs */
export interface CatalogQuery {
  kind?: 'wearable' | 'emote'
  /** A wearable or emote category. 'all' lists every emote. */
  category?: string
  creator?: string
  contractAddress?: string
  /** Only items on this chain. The first Decentraland wearables are on Ethereum. */
  network?: 'ETHEREUM' | 'MATIC'
  /** '' for any rarity */
  rarity?: string
  /** Price limits in MANA */
  minPrice?: number
  maxPrice?: number
  page: number
  pageSize: number
  search?: string
  sort: SortOption
  onSaleOnly?: boolean
}

/** Creators write names and descriptions, so drop anything the UI would read as formatting */
function clean(text: string): string {
  return String(text).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()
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
function toMana(wei: string | undefined): number | null {
  if (wei === undefined) return null
  const mana = Number(wei) / 1e18
  return mana < 1e15 ? mana : null
}

function toItem(raw: any): CatalogItem {
  const emote = raw.category === 'emote'
  const data = emote ? raw.data?.emote : raw.data?.wearable
  return {
    kind: emote ? 'emote' : 'wearable',
    urn: raw.urn,
    name: clean(raw.name ?? 'Unknown'),
    category: data?.category ?? '',
    marketPath: raw.url,
    creator: raw.creator,
    thumbnail: raw.thumbnail ?? thumbnailUrl(raw.urn),
    rarity: raw.rarity ?? 'common',
    // minPrice includes resales; price only counts while the creator is still selling
    price: toMana(raw.minPrice ?? (raw.isOnSale ? raw.price : undefined)),
    creditPrice: creditPrice(raw),
    bodyShapes: data?.bodyShapes ?? [],
    loop: data?.loop
  }
}

/** Credits (1 Credit = 1 MANA) only pay for primary sales on Polygon, of items priced at 1 MANA or more */
function creditPrice(raw: any): number | null {
  if (!raw.isOnSale || !(raw.available > 0) || raw.network !== 'MATIC') return null
  const price = toMana(raw.price)
  return price !== null && price >= 1 ? price : null
}

async function getJson(url: string): Promise<any> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`)
  return response.json()
}

async function postJson(url: string, body: unknown): Promise<any> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`)
  return response.json()
}

/** A pasted URN or Marketplace link points at one item. Returns the query that finds it. */
function itemQuery(text: string): string | null {
  const urn = text.match(/urn:decentraland:[a-z]+:collections-v2:0x[0-9a-f]{40}:\d+/i)
  if (urn) return `urn=${urn[0].toLowerCase()}`
  const link = text.match(/(0x[0-9a-f]{40})\/items\/(\d+)/i)
  return link ? `id=${link[1].toLowerCase()}-${link[2]}` : null
}

/** Looks up Marketplace listings by URN, for items that are not in the list being browsed */
export async function fetchItemsByUrn(urns: string[]): Promise<CatalogItem[]> {
  const ids = urns
    .map((urn) => urn.match(/(0x[0-9a-f]{40}):(\d+)$/i))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => `id=${m[1].toLowerCase()}-${m[2]}`)
  if (ids.length === 0) return []
  const json = await getJson(`${CATALOG_URL}?first=${ids.length}&${ids.join('&')}`)
  return (json.data ?? []).map(toItem)
}

/** The month's most bought items, best first */
export async function fetchBestSellers(kind: 'wearables' | 'emotes', count: number): Promise<CatalogItem[]> {
  const ranking = await getJson(`${API}/v1/rankings/${kind}/month?first=${count}&sortBy=most_sales`)
  const ids: string[] = (ranking.data ?? []).map((r: any) => r.id)
  if (ids.length === 0) return []
  const json = await getJson(`${CATALOG_URL}?first=${ids.length}&${ids.map((id) => `id=${id}`).join('&')}`)
  const found = new Map<string, any>((json.data ?? []).map((raw: any) => [raw.id, raw]))
  return ids.map((id) => found.get(id)).filter((raw) => !!raw).map(toItem)
}

/** Today's best selling creator and wearables, best first */
export async function fetchDailyTop(): Promise<{
  creator: { address: string; sales: number } | null
  wearables: Array<{ item: CatalogItem; sales: number }>
  emotes: Array<{ item: CatalogItem; sales: number }>
}> {
  const [creators, ranking, emoteRanking] = await Promise.all([
    getJson(`${API}/v1/rankings/creators/day?first=1&sortBy=most_sales`),
    getJson(`${API}/v1/rankings/wearables/day?first=8&sortBy=most_sales`),
    getJson(`${API}/v1/rankings/emotes/day?first=5&sortBy=most_sales`)
  ])
  const top = creators.data?.[0]
  const resolve = async (ranked: Array<{ id: string; sales: number }>) => {
    if (ranked.length === 0) return []
    const json = await getJson(`${CATALOG_URL}?first=${ranked.length}&${ranked.map((r) => `id=${r.id}`).join('&')}`)
    const found = new Map<string, any>((json.data ?? []).map((raw: any) => [raw.id, raw]))
    return ranked.filter((r) => found.has(r.id)).map((r) => ({ item: toItem(found.get(r.id)), sales: r.sales }))
  }
  const [wearables, emotes] = await Promise.all([resolve(ranking.data ?? []), resolve(emoteRanking.data ?? [])])
  return { creator: top ? { address: String(top.id), sales: top.sales ?? 0 } : null, wearables, emotes }
}

/**
 * Which of these emotes come with sound. It looks at the files of each emote,
 * because the catalog's hasSound flag is false for some that do have audio.
 */
export async function findEmotesWithSound(urns: string[]): Promise<Set<string>> {
  const entities: any[] = await postJson('https://peer.decentraland.org/content/entities/active', { pointers: urns })
  const noisy = new Set<string>()
  for (const entity of entities) {
    if (!(entity.content ?? []).some((c: any) => /\.(mp3|ogg|wav)$/i.test(c.file))) continue
    for (const pointer of entity.pointers ?? []) noisy.add(String(pointer).toLowerCase())
  }
  return noisy
}

export async function fetchCatalog(query: CatalogQuery): Promise<{ items: CatalogItem[]; total: number }> {
  let url = `${CATALOG_URL}?first=${query.pageSize}&skip=${query.page * query.pageSize}&sortBy=${query.sort}`
  const pasted = query.search ? itemQuery(query.search) : null
  if (pasted) {
    // One exact item, so the category and filters don't apply
    const found = await getJson(`${CATALOG_URL}?first=1&${pasted}`)
    const items = (found.data ?? []).map(toItem)
    return { items, total: items.length }
  }
  if (query.kind) url += `&category=${query.kind}`
  if (query.kind === 'wearable' && query.category) url += `&wearableCategory=${query.category}`
  if (query.kind === 'emote' && query.category !== 'all') url += `&emoteCategory=${query.category}`
  if (query.creator) url += `&creator=${query.creator}`
  if (query.contractAddress) url += `&contractAddress=${query.contractAddress}`
  if (query.network) url += `&network=${query.network}`
  if (query.rarity) url += `&rarity=${query.rarity}`
  if (query.minPrice !== undefined) url += `&minPrice=${query.minPrice}`
  if (query.maxPrice !== undefined) url += `&maxPrice=${query.maxPrice}`
  if (query.search) url += `&search=${encodeURIComponent(query.search)}`
  // Sorting by price only makes sense for items that have one
  const priced = query.minPrice !== undefined || query.maxPrice !== undefined
  if (query.onSaleOnly || priced || query.sort === 'cheapest') url += '&isOnSale=true'

  const json = await getJson(url)
  // Creators and collections can also hold names, land and so on, which can't be tried on
  const raw = (json.data ?? []).filter((r: any) => r.category === 'wearable' || r.category === 'emote')
  return { items: raw.map(toItem), total: json.total ?? raw.length }
}

export async function fetchTrending(): Promise<CatalogItem[]> {
  const json = await getJson(`${API}/v1/trendings?size=30`)
  return (json.data ?? []).filter((r: any) => r.category === 'wearable' || r.category === 'emote').map(toItem)
}

export interface Collection {
  name: string
  contractAddress: string
  creator: string
  size: number
}

export async function fetchCollections(query: {
  creator?: string
  contractAddress?: string
  search?: string
  page: number
  pageSize: number
}): Promise<{ items: Collection[]; total: number }> {
  let url = `${API}/v1/collections?first=${query.pageSize}&skip=${query.page * query.pageSize}&sortBy=recently_listed`
  if (query.creator) url += `&creator=${query.creator}`
  if (query.contractAddress) url += `&contractAddress=${query.contractAddress}`
  if (query.search) url += `&search=${encodeURIComponent(query.search)}`
  const json = await getJson(url)
  const items: Collection[] = (json.data ?? []).map((c: any) => ({
    name: clean(c.name),
    contractAddress: c.contractAddress,
    creator: c.creator,
    size: c.size
  }))
  return { items, total: json.total ?? items.length }
}

/** A collection has no picture of its own, so use its first item's */
export function collectionThumbnail(contractAddress: string): string {
  return thumbnailUrl(`urn:decentraland:matic:collections-v2:${contractAddress}:0`)
}

export interface Creator {
  address: string
  /** A short line under their name */
  note: string
  collections?: number
  /** Items across all their collections */
  items?: number
  /** When they last listed a collection, in ms */
  latest?: number
  /** Sales in the last 30 days */
  sales?: number
}

export async function fetchTopCreators(): Promise<Creator[]> {
  const json = await getJson(`${API}/v1/rankings/creators/week?first=20`)
  return (json.data ?? []).map((c: any) => ({ address: c.id, note: `${c.sales} sales this week` }))
}

const names = new Map<string, string>()

export function creatorName(address: string): string {
  return names.get(address.toLowerCase()) || `${address.slice(0, 6)}...${address.slice(-4)}`
}

export function hasName(address: string): boolean {
  return !!names.get(address.toLowerCase())
}

/** Looks up profile names, so creatorName can show them */
export function requestNames(addresses: string[]): void {
  executeTask(() => loadNames(addresses))
}

/** Fetches the profile names of the creators not known yet, 50 at a time */
async function loadNames(addresses: string[]): Promise<void> {
  const unknown = [...new Set(addresses.map((a) => a.toLowerCase()))].filter((a) => !names.has(a))
  for (const address of unknown) names.set(address, '')
  const chunks: string[][] = []
  for (let i = 0; i < unknown.length; i += 50) chunks.push(unknown.slice(i, i + 50))
  // Eight requests at a time, so a thousand creators take seconds rather than a minute
  for (let i = 0; i < chunks.length; i += 8) {
    await Promise.all(
      chunks.slice(i, i + 8).map(async (chunk) => {
        try {
          const profiles = await postJson(`${LAMBDAS}/profiles`, { ids: chunk })
          for (const profile of profiles) {
            const avatar = profile.avatars?.[0]
            if (avatar?.name) names.set(String(avatar.ethAddress ?? avatar.userId).toLowerCase(), clean(avatar.name))
          }
        } catch (error) {
          console.error('[catalog] could not load names', error)
          for (const address of chunk) names.delete(address)
        }
      })
    )
  }
}

let allCreators: Promise<Creator[]> | undefined

/**
 * Every creator who has published a collection, built by reading all collections (a handful of
 * requests) and adding this month's sales. Kept for the session so searching is instant.
 */
export function loadAllCreators(): Promise<Creator[]> {
  allCreators ??= (async () => {
    const byAddress = new Map<string, Creator>()
    for (let skip = 0, total = 1; skip < total; skip += 1000) {
      const json = await getJson(`${API}/v1/collections?first=1000&skip=${skip}&sortBy=recently_listed`)
      total = json.total ?? 0
      for (const c of json.data ?? []) {
        const key = String(c.creator).toLowerCase()
        const creator = byAddress.get(key) ?? { address: key, note: '', collections: 0, items: 0, latest: 0, sales: 0 }
        creator.collections = (creator.collections ?? 0) + 1
        creator.items = (creator.items ?? 0) + (c.size ?? 0)
        creator.latest = Math.max(creator.latest ?? 0, c.createdAt ?? 0)
        byAddress.set(key, creator)
      }
    }
    try {
      const ranking = await getJson(`${API}/v1/rankings/creators/month?first=500`)
      for (const r of ranking.data ?? []) {
        const creator = byAddress.get(String(r.id).toLowerCase())
        if (creator) creator.sales = r.sales ?? 0
      }
    } catch (error) {
      console.error('[catalog] could not load sales', error)
    }
    const list = [...byAddress.values()]
    for (const creator of list) creator.note = describeCreator(creator)
    await loadNames(list.map((c) => c.address))
    return list
  })().catch((error) => {
    allCreators = undefined
    throw error
  })
  return allCreators
}

function describeCreator(c: Creator): string {
  const collections = c.collections ?? 0
  return `${collections} ${collections === 1 ? 'collection' : 'collections'} - ${c.items ?? 0} items`
}

/** Owners of a Decentraland NAME that matches, who have published a collection */
export async function findNameOwners(name: string): Promise<Creator[]> {
  const json = await getJson(`${API}/v1/nfts?category=ens&first=20&search=${encodeURIComponent(name)}`)
  const owners = (json.data ?? []).map((r: any) => String(r.nft.owner).toLowerCase())
  return (await loadAllCreators()).filter((c) => owners.includes(c.address))
}

export interface Profile {
  address: string
  name: string
  look: Look
}

function toColor(c: any, fallback: RGB): RGB {
  const color = c?.color
  return color && [color.r, color.g, color.b].every((n: any) => typeof n === 'number') ? { r: color.r, g: color.g, b: color.b } : fallback
}

/** Public profiles of any wallets, online or not. Wallets without a profile are left out. */
export async function fetchProfiles(addresses: string[]): Promise<Profile[]> {
  if (addresses.length === 0) return []
  const profiles = await postJson(`${LAMBDAS}/profiles`, { ids: addresses.map((a) => a.toLowerCase()) })
  const found: Profile[] = []
  for (const profile of profiles) {
    const avatar = profile.avatars?.[0]
    const body = avatar?.avatar
    if (!body || !Array.isArray(body.wearables)) continue
    const address = String(avatar.ethAddress ?? avatar.userId).toLowerCase()
    found.push({
      address,
      name: clean(avatar.name || '') || `${address.slice(0, 6)}...${address.slice(-4)}`,
      look: {
        // Old profiles use dcl:// ids and owned copies carry a token id, neither is needed to try an item on
        items: body.wearables
          .map((urn: string) => itemUrn(urn.replace(/^dcl:\/\/base-avatars\//, 'urn:decentraland:off-chain:base-avatars:')))
          .slice(0, 32)
          .map((urn: string) => ({ urn, name: urn.split(':').pop() ?? urn })),
        bodyShape: body.bodyShape,
        skinColor: toColor(body.skin, { r: 0.6, g: 0.46, b: 0.36 }),
        hairColor: toColor(body.hair, { r: 0.28, g: 0.14, b: 0 }),
        eyeColor: toColor(body.eyes, { r: 0.37, g: 0.22, b: 0.1 })
      }
    })
  }
  return found
}

/** Wallets of Decentraland NAME owners matching the text */
export async function findNameAddresses(name: string): Promise<string[]> {
  const json = await getJson(`${API}/v1/nfts?category=ens&first=10&search=${encodeURIComponent(name)}`)
  return (json.data ?? []).map((r: any) => String(r.nft.owner).toLowerCase())
}

export interface Store {
  description: string
  cover: string
}

/** What a creator wrote in their Marketplace store settings, if anything */
export async function fetchStore(address: string): Promise<Store | null> {
  try {
    const pointer = `urn:decentraland:off-chain:marketplace-stores:${address.toLowerCase()}`
    const [entity] = await postJson(`${CONTENT}/entities/active`, { pointers: [pointer] })
    if (!entity) return null
    const file = entity.metadata?.images?.find((i: any) => i.name === 'cover')?.file
    const hash = entity.content?.find((c: any) => c.file === file)?.hash
    return {
      description: clean(entity.metadata?.description ?? ''),
      cover: hash ? `${CONTENT}/contents/${hash}` : ''
    }
  } catch (error) {
    console.error('[catalog] could not load store', error)
    return null
  }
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
