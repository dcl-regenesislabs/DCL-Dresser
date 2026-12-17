// Under the avatar: what the whole outfit costs, and a list to buy its items from
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { thumbnailUrl } from '../marketplaceApi'
import { outfitPrice } from '../outfitPrice'
import { openMarketplace } from './ItemGrid'
import { Coin, PriceTag, amount } from './Price'
import { Btn, COLORS, FRAME, Text } from './theme'

let listOpen = false

function Note(props: { value: string }) {
  return <UiEntity uiTransform={{ height: 30 }} uiText={{ value: props.value, fontSize: 14, color: COLORS.muted, textAlign: 'middle-left' }} />
}

export function PriceBar() {
  const price = outfitPrice()
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: FRAME.left, bottom: FRAME.bottom - 168 },
        width: FRAME.width,
        height: 44,
        padding: { left: 12, right: 6 },
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 12,
        pointerFilter: 'block'
      }}
      uiBackground={{ color: COLORS.panel }}
    >
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
        <UiEntity uiTransform={{ margin: { right: 10 } }}><Note value="Outfit" /></UiEntity>
        {price.loading ? (
          <Note value="..." />
        ) : price.forSale.length === 0 ? (
          <Note value="nothing to buy" />
        ) : (
          <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
            <Coin icon="mana" value={amount(price.mana)} size={15} />
            {price.credits > 0 ? <Coin icon="credits" value={amount(price.credits)} size={15} /> : null}
          </UiEntity>
        )}
      </UiEntity>
      <Btn id="buy-list" label={listOpen ? 'Hide list' : 'Buy list'} width={110} height={34} fontSize={14} active={listOpen}
        disabled={price.items.length === 0} onClick={() => (listOpen = !listOpen)} />
    </UiEntity>
  )
}

/** Every Marketplace item in the outfit with its price and a link to buy it */
export function BuyList() {
  if (!listOpen) return null
  const price = outfitPrice()
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: FRAME.left, bottom: FRAME.bottom - 116 },
        width: FRAME.width,
        height: 300,
        padding: 8,
        flexDirection: 'column',
        overflow: 'scroll',
        borderRadius: 16,
        pointerFilter: 'block'
      }}
      uiBackground={{ color: COLORS.panel }}
    >
      {price.items.map(({ worn, listing }) => (
        <UiEntity key={worn.urn} uiTransform={{ width: '100%', height: 56, margin: { bottom: 4 }, padding: 4, flexDirection: 'row', alignItems: 'center', flexShrink: 0, borderRadius: 10 }}
          uiBackground={{ color: COLORS.surface }}>
          <UiEntity uiTransform={{ width: 44, height: 44, margin: { right: 8 }, flexShrink: 0 }}
            uiBackground={{ textureMode: 'stretch', texture: { src: thumbnailUrl(worn.urn) } }} />
          <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
            <Text value={worn.name.length > 20 ? `${worn.name.slice(0, 18)}..` : worn.name} size={14} height={24} />
            {listing ? <PriceTag item={listing} size={12} /> : <Text value={listing === null ? 'Not listed' : '...'} size={12} muted height={22} />}
          </UiEntity>
          {listing && worn.marketPath ? (
            <Btn id={`buy-worn-${worn.urn}`} label={listing.price !== null ? 'Buy' : 'View'} width={60} height={34} fontSize={14} active={listing.price !== null} onClick={() => openMarketplace(worn.marketPath!)} />
          ) : null}
        </UiEntity>
      ))}
      {price.items.length === 0 ? <Text value="No Marketplace items on yet." muted center height={80} /> : null}
    </UiEntity>
  )
}
