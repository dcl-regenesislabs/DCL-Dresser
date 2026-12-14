export type WearableCategory =
  | 'upper_body'
  | 'lower_body'
  | 'feet'
  | 'hands_wear'
  | 'hair'
  | 'facial_hair'
  | 'eyebrows'
  | 'eyes'
  | 'mouth'
  | 'hat'
  | 'helmet'
  | 'top_head'
  | 'mask'
  | 'eyewear'
  | 'earring'
  | 'tiara'
  | 'skin'

export interface RGB {
  r: number
  g: number
  b: number
}

/** One wearable on the avatar. Name and category may be unknown until metadata loads. */
export interface Worn {
  urn: string
  name: string
  category?: string
  /** Marketplace path, e.g. /contracts/0x.../items/0. Missing for base wearables. */
  marketPath?: string
}

export interface Look {
  items: Worn[]
  bodyShape: string
  skinColor: RGB
  hairColor: RGB
  eyeColor: RGB
}

export interface CatalogItem extends Worn {
  category: WearableCategory
  thumbnail: string
  rarity: string
  /** Price in MANA, or null when the item is not for sale. */
  price: number | null
  bodyShapes: string[]
}
