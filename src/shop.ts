// Collections and creator stores: which page is open, and what it has loaded
import { executeTask } from '@dcl/sdk/ecs'
import { FEATURED_COLLECTIONS } from './featured'
import {
  Collection,
  Creator,
  fetchBestSellers,
  fetchCatalog,
  fetchCollections,
  fetchStore,
  fetchTopCreators,
  fetchTrending,
  creatorName,
  hasName,
  findNameOwners,
  loadAllCreators,
  requestNames,
  Store
} from './marketplaceApi'
import { PAGE_SIZE, Paged } from './paged'
import { CatalogItem } from './types'

export type CreatorSort = 'sales' | 'collections' | 'newest' | 'name'

export type ShopPage =
  | { type: 'featured' }
  | { type: 'favorites' }
  | { type: 'collections' }
  | { type: 'creators' }
  | { type: 'collection'; collection: Collection }
  | { type: 'creator'; address: string; view: 'collections' | 'items' }

export const shop = {
  page: { type: 'collections' } as ShopPage,
  search: '',
  /** Store settings of the open creator, if they filled them in */
  store: null as Store | null,
  /** Every creator who has published something, with their stats */
  creators: [] as Creator[],
  creatorSort: 'sales' as CreatorSort,
  /** Only creators who sold something in the last 30 days */
  soldRecently: false,
  /** Only creators with at least 5 collections */
  bigCatalog: false,
  /** Only creators with a profile name */
  namedOnly: false,
  /** Creators shown so far, grown with Show more */
  creatorLimit: 30,
  /** Creators whose Decentraland NAME matches the search */
  nameMatches: [] as string[],
  /** This week's best selling creators, for the home page */
  topCreators: [] as Creator[],
  creatorsLoading: false,
  creatorsError: '',
  /** Collections picked by hand, then the ones behind this month's best sellers */
  hot: [] as Collection[],
  newest: [] as Collection[],
  trending: [] as CatalogItem[],
  bestWearables: [] as CatalogItem[],
  bestEmotes: [] as CatalogItem[]
}

export const items = new Paged<CatalogItem>((i) => i.urn)
export const collections = new Paged<Collection>((c) => c.contractAddress)

/** Pages to return to with Back */
let history: ShopPage[] = []
let creatorRequest = 0

export function canGoBack(): boolean {
  return history.length > 0
}

/** Opens a top level page */
export function openSection(type: 'featured' | 'collections' | 'creators' | 'favorites'): void {
  history = []
  shop.search = ''
  show({ type })
}

export function openCollection(collection: Collection): void {
  history.push(shop.page)
  show({ type: 'collection', collection })
}

/** Opens the collection an item belongs to */
export function openCollectionOf(item: CatalogItem): void {
  const contractAddress = item.urn.split(':')[4]
  if (!contractAddress) return
  executeTask(async () => {
    try {
      const [collection] = (await fetchCollections({ contractAddress, page: 0, pageSize: 1 })).items
      if (collection) openCollection(collection)
    } catch (error) {
      console.error('[shop] could not open the collection', error)
    }
  })
}

export function openCreator(address: string): void {
  history.push(shop.page)
  shop.store = null
  show({ type: 'creator', address, view: 'collections' })
  executeTask(async () => {
    const store = await fetchStore(address)
    if (shop.page.type === 'creator' && shop.page.address === address) shop.store = store
  })
}

export function setCreatorView(view: 'collections' | 'items'): void {
  if (shop.page.type === 'creator') show({ ...shop.page, view })
}

export function goBack(): void {
  const previous = history.pop()
  if (!previous) return
  if (previous.type === 'creator') {
    openCreator(previous.address)
    history.pop()
  } else show(previous)
}

export function searchShop(search: string): void {
  shop.search = search
  history = []
  // Search stays on creators when you are there, otherwise it looks through collections
  show({ type: shop.page.type === 'creators' ? 'creators' : 'collections' })
}

/** Loads whatever the current page needs */
export function refresh(): void {
  show(shop.page)
}

function show(page: ShopPage): void {
  shop.page = page
  if (page.type === 'collections') {
    collections.reset((p) => fetchCollections({ search: shop.search, page: p, pageSize: PAGE_SIZE }))
    // A search also looks for creators with that name, shown above the collections
    if (shop.search) loadCreators()
  } else if (page.type === 'collection') {
    const contractAddress = page.collection.contractAddress
    items.reset((p) => fetchCatalog({ contractAddress, page: p, pageSize: PAGE_SIZE, sort: 'newest' }))
    requestNames([page.collection.creator])
  } else if (page.type === 'creator') {
    const creator = page.address
    requestNames([creator])
    if (page.view === 'items') {
      items.reset((p) => fetchCatalog({ creator, page: p, pageSize: PAGE_SIZE, sort: 'newest' }))
    } else {
      collections.reset((p) => fetchCollections({ creator, page: p, pageSize: PAGE_SIZE }))
    }
  } else if (page.type === 'creators') {
    loadCreators()
  } else if (page.type === 'featured') {
    loadFeatured()
  }
}

function loadCreators(): void {
  const request = ++creatorRequest
  const search = shop.search
  shop.nameMatches = []
  shop.creatorLimit = 30
  shop.creatorsError = ''
  shop.creatorsLoading = shop.creators.length === 0
  executeTask(async () => {
    try {
      shop.creators = await loadAllCreators()
      requestNames(shop.creators.map((c) => c.address))
      if (search && request === creatorRequest) {
        const owners = await findNameOwners(search).catch(() => [])
        if (request === creatorRequest) shop.nameMatches = owners.map((c) => c.address)
      }
    } catch (error) {
      if (request !== creatorRequest) return
      console.error('[shop] creators failed', error)
      shop.creatorsError = 'Could not reach the Marketplace.'
    }
    if (request === creatorRequest) shop.creatorsLoading = false
  })
}

/** The creators matching the search and filters, in the chosen order */
export function visibleCreators(): Creator[] {
  const text = shop.search.toLowerCase()
  const list = shop.creators.filter((c) => {
    if (text && !creatorName(c.address).toLowerCase().includes(text) && !c.address.includes(text) && !shop.nameMatches.includes(c.address)) {
      return false
    }
    if (shop.soldRecently && !c.sales) return false
    if (shop.bigCatalog && (c.collections ?? 0) < 5) return false
    if (shop.namedOnly && !hasName(c.address)) return false
    return true
  })
  const sort = shop.creatorSort
  return list.sort((a, b) => {
    if (sort === 'name') return creatorName(a.address).localeCompare(creatorName(b.address))
    if (sort === 'collections') return (b.collections ?? 0) - (a.collections ?? 0)
    if (sort === 'newest') return (b.latest ?? 0) - (a.latest ?? 0)
    return (b.sales ?? 0) - (a.sales ?? 0) || (b.collections ?? 0) - (a.collections ?? 0)
  })
}

export function setCreatorSort(sort: CreatorSort): void {
  shop.creatorSort = sort
  shop.creatorLimit = 30
}

export function toggleCreatorFilter(filter: 'soldRecently' | 'bigCatalog' | 'namedOnly'): void {
  shop[filter] = !shop[filter]
  shop.creatorLimit = 30
}

export function showMoreCreators(): void {
  shop.creatorLimit += 30
}

/** What the home page shows: the Featured lists and the top creators */
export function requestHome(): void {
  loadFeatured()
  fill('top creators', async () => {
    shop.topCreators = await fetchTopCreators()
    requestNames(shop.topCreators.map((c) => c.address))
  })
}

/** Fills one part of the Featured page, so a failed request only leaves its own part empty */
function fill(what: string, task: () => Promise<void>): void {
  executeTask(async () => {
    try {
      await task()
    } catch (error) {
      console.error(`[shop] ${what} failed`, error)
    }
  })
}

function loadFeatured(): void {
  fill('trending', async () => {
    shop.trending = (await fetchTrending()).slice(0, 12)
  })
  fill('best emotes', async () => {
    shop.bestEmotes = await fetchBestSellers('emotes', 12)
  })
  fill('best sellers', async () => {
    shop.bestWearables = await fetchBestSellers('wearables', 24)
    const sellers = shop.bestWearables.map((i) => i.urn.split(':')[4])
    shop.hot = await findCollections([...FEATURED_COLLECTIONS, ...sellers])
    requestNames(shop.hot.map((c) => c.creator))
  })
  fill('new collections', async () => {
    shop.newest = (await fetchCollections({ page: 0, pageSize: 9 })).items
  })
}

async function findCollections(addresses: string[]): Promise<Collection[]> {
  const unique = addresses.filter((a, index) => !!a && addresses.indexOf(a) === index).slice(0, 9)
  const results = await Promise.all(
    unique.map((contractAddress) => fetchCollections({ contractAddress, page: 0, pageSize: 1 }))
  )
  return results.reduce<Collection[]>((all, result) => all.concat(result.items), [])
}
