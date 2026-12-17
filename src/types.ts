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
  /** False for an item that is known not to be for sale */
  forSale?: boolean
}

export interface Look {
  items: Worn[]
  bodyShape: string
  skinColor: RGB
  hairColor: RGB
  eyeColor: RGB
  /** The street a mannequin's outfit was made for */
  street?: 'gold' | 'fresh'
}

/** A Marketplace listing: a wearable or an emote. */
export interface CatalogItem extends Worn {
  kind: 'wearable' | 'emote'
  /** Wallet address of whoever published it */
  creator?: string
  category: string
  /** True for emotes that repeat until stopped */
  loop?: boolean
  thumbnail: string
  rarity: string
  /** Price in MANA, or null when the item is not for sale. */
  price: number | null
  /** What it costs in Marketplace Credits, when the creator is still selling it (Credits only work on those) */
  creditPrice: number | null
  bodyShapes: string[]
}
