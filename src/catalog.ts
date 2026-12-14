// State for the catalog browser. The UI re-renders every frame and reads it directly.
import { executeTask } from '@dcl/sdk/ecs'
import { fetchCatalog, SortOption } from './marketplaceApi'
import { CatalogItem, WearableCategory } from './types'

export const PAGE_SIZE = 30

export const CATEGORY_GROUPS: Array<{ label: string; categories: Array<[WearableCategory, string]> }> = [
  {
    label: 'Clothing',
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
    categories: [
      ['hair', 'Hair'],
      ['facial_hair', 'Beard'],
      ['eyes', 'Eyes'],
      ['eyebrows', 'Brows'],
      ['mouth', 'Mouth']
    ]
  }
]

export const catalog = {
  group: 0,
  category: 'upper_body' as WearableCategory,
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
  catalog.loading = true
  catalog.error = ''

  executeTask(async () => {
    try {
      const result = await fetchCatalog({ ...catalog, page, pageSize: PAGE_SIZE })
      if (request !== latestRequest) return // a newer search replaced this one
      const known = new Set(catalog.items.map((i) => i.urn))
      catalog.items = catalog.items.concat(result.items.filter((i) => !known.has(i.urn)))
      catalog.total = result.total
    } catch (error) {
      if (request !== latestRequest) return
      console.error('[catalog] load failed', error)
      catalog.error = 'Could not reach the Marketplace.'
    }
    catalog.loading = false
  })
}

/** Changes filters and reloads from the first page. */
export function filterCatalog(changes: Partial<Pick<typeof catalog, 'category' | 'sort' | 'onSaleOnly' | 'search'>>): void {
  Object.assign(catalog, changes, { page: 0 })
  loadCatalog()
}

export function selectGroup(index: number): void {
  catalog.group = index
  filterCatalog({ category: CATEGORY_GROUPS[index].categories[0][0] })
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
