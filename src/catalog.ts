// State for the catalog browser. The UI re-renders every frame and reads it directly.
import { executeTask } from '@dcl/sdk/ecs'
import { fetchCatalog, SortOption } from './marketplaceApi'
import { CatalogItem } from './types'

export const PAGE_SIZE = 30

/** The emote category that shows the built-in emotes instead of the Marketplace */
export const BASIC_EMOTES = 'basic'

export const PRICE_RANGES: Array<{ label: string; min?: number; max?: number }> = [
  { label: 'Any' },
  { label: 'Up to 10', max: 10 },
  { label: '10 - 100', min: 10, max: 100 },
  { label: '100+', min: 100 }
]

export const CATEGORY_GROUPS: Array<{ label: string; kind: 'wearable' | 'emote'; categories: Array<[string, string]> }> = [
  {
    label: 'Clothing',
    kind: 'wearable',
    categories: [
      ['upper_body', 'Tops'],
      ['lower_body', 'Bottoms'],
      ['feet', 'Shoes'],
      ['hands_wear', 'Gloves'],
      ['skin', 'Skins']
    ]
  },
  {
    label: 'Accessories',
    kind: 'wearable',
    categories: [
      ['hat', 'Hats'],
      ['helmet', 'Helmets'],
      ['top_head', 'Top head'],
      ['mask', 'Masks'],
      ['eyewear', 'Eyewear'],
      ['earring', 'Earrings'],
      ['tiara', 'Tiaras']
    ]
  },
  {
    label: 'Head',
    kind: 'wearable',
    categories: [
      ['hair', 'Hair'],
      ['facial_hair', 'Beard'],
      ['eyes', 'Eyes'],
      ['eyebrows', 'Brows'],
      ['mouth', 'Mouth']
    ]
  },
  {
    label: 'Emotes',
    kind: 'emote',
    categories: [
      ['all', 'All'],
      ['dance', 'Dance'],
      ['poses', 'Poses'],
      ['fun', 'Fun'],
      ['greetings', 'Greetings'],
      ['stunt', 'Stunts'],
      ['reaction', 'Reactions'],
      ['horror', 'Horror'],
      ['miscellaneous', 'Other'],
      [BASIC_EMOTES, 'Basic']
    ]
  }
]

export const catalog = {
  group: 0,
  category: 'upper_body',
  rarity: '',
  /** Index into PRICE_RANGES */
  price: 0,
  sort: 'newest' as SortOption,
  onSaleOnly: false,
  search: '',
  page: 0,
  total: 0,
  items: [] as CatalogItem[],
  loading: false,
  error: ''
}

let latestRequest = 0

/** Loads the current page. Page 0 replaces the list, later pages are added to it. */
export function loadCatalog(): void {
  const request = ++latestRequest
  const page = catalog.page
  if (page === 0) catalog.items = []
  catalog.error = ''
  if (catalog.category === BASIC_EMOTES) {
    catalog.loading = false
    catalog.total = 0
    return
  }
  catalog.loading = true
  const range = PRICE_RANGES[catalog.price]

  executeTask(async () => {
    try {
      const result = await fetchCatalog({
        ...catalog,
        kind: CATEGORY_GROUPS[catalog.group].kind,
        minPrice: range.min,
        maxPrice: range.max,
        page,
        pageSize: PAGE_SIZE
      })
      if (request !== latestRequest) return // a newer search replaced this one
      const known = new Set(catalog.items.map((i) => i.urn))
      catalog.items = catalog.items.concat(result.items.filter((i) => !known.has(i.urn)))
      // The API can report matches it then does not return
      catalog.total = catalog.items.length === 0 ? 0 : result.total
    } catch (error) {
      if (request !== latestRequest) return
      console.error('[catalog] load failed', error)
      catalog.error = 'Could not reach the Marketplace.'
    }
    catalog.loading = false
  })
}

/** Changes filters and reloads from the first page. */
export function filterCatalog(
  changes: Partial<Pick<typeof catalog, 'category' | 'sort' | 'onSaleOnly' | 'search' | 'rarity' | 'price'>>
): void {
  Object.assign(catalog, changes, { page: 0 })
  // The built-in emotes can't be searched, so a search looks through all emotes
  if (catalog.search && catalog.category === BASIC_EMOTES) catalog.category = 'all'
  loadCatalog()
}

export function selectGroup(index: number, category?: string): void {
  catalog.group = index
  filterCatalog({ category: category ?? CATEGORY_GROUPS[index].categories[0][0] })
}

export function hasMore(): boolean {
  return (catalog.page + 1) * PAGE_SIZE < catalog.total
}

export function loadMore(): void {
  if (catalog.loading) return
  // After an error, retry the same page instead of skipping it
  if (!catalog.error && hasMore()) catalog.page++
  loadCatalog()
}
