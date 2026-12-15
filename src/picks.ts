// The item last clicked, and the ones the player has hearted. Both last for the visit.
import { CatalogItem } from './types'

let selected: CatalogItem | null = null
const favorites: CatalogItem[] = []

export function getSelected(): CatalogItem | null {
  return selected
}

export function select(item: CatalogItem | null): void {
  selected = item
}

export function getFavorites(): CatalogItem[] {
  return favorites
}

export function isFavorite(urn: string): boolean {
  return favorites.some((i) => i.urn === urn)
}

export function toggleFavorite(item: CatalogItem): void {
  const index = favorites.findIndex((i) => i.urn === item.urn)
  if (index === -1) favorites.unshift(item)
  else favorites.splice(index, 1)
}
