// A price with the MANA icon, plus the Credits icon and amount when Credits can pay for it.
// 1 Credit = 1 MANA, so the number is the same. Credits only cover primary sales.
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { CatalogItem } from '../types'
import { COLORS } from './theme'

/** 1234.5 -> "1235", 0.5 -> "0.5", 12000 -> "12K" */
export function amount(price: number): string {
  if (price >= 1e6) return `${Math.round(price / 1e5) / 10}M`
  if (price >= 1e4) return `${Math.round(price / 100) / 10}K`
  return `${price < 10 ? Math.round(price * 100) / 100 : Math.round(price)}`
}

export function Coin(props: { icon: 'mana' | 'credits'; value: string; size: number }) {
  const icon = props.size + 2
  return (
    <UiEntity uiTransform={{ height: props.size + 6, flexDirection: 'row', alignItems: 'center', margin: { right: 10 }, flexShrink: 0 }}>
      <UiEntity
        uiTransform={{ width: icon, height: icon, margin: { right: 4 } }}
        uiBackground={{ textureMode: 'stretch', texture: { src: `assets/images/icon-${props.icon}.png` } }}
      />
      <UiEntity
        uiTransform={{ height: props.size + 6 }}
        uiText={{ value: props.value, fontSize: props.size, color: COLORS.muted, textAlign: 'middle-left' }}
      />
    </UiEntity>
  )
}

export function PriceTag(props: { item: CatalogItem; size?: number }) {
  const size = props.size ?? 13
  const { price, creditPrice } = props.item
  if (price === null) return <Coin icon="mana" value="Not for sale" size={size} />
  return (
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
      {price === 0 ? (
        <UiEntity uiTransform={{ height: size + 6 }} uiText={{ value: 'Free', fontSize: size, color: COLORS.muted, textAlign: 'middle-left' }} />
      ) : (
        <Coin icon="mana" value={amount(price)} size={size} />
      )}
      {creditPrice !== null ? <Coin icon="credits" value={amount(creditPrice)} size={size} /> : null}
    </UiEntity>
  )
}
