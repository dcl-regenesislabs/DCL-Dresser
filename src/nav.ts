// Which tab of the browser is showing
import { catalog, selectGroup } from './catalog'

export type TabId = 'home' | 'catalog' | 'shop' | 'body' | 'outfits' | 'players'

export const nav = { tab: 'home' as TabId }

export function showTab(tab: TabId): void {
  nav.tab = tab
}

/** Opens a catalog group, optionally at one of its categories */
export function showCatalog(group: number, category?: string): void {
  nav.tab = 'catalog'
  if (group !== catalog.group || category) selectGroup(group, category)
}
