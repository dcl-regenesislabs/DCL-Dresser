// A strip under the grid about the item last clicked, with ways to find more like it
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { isPinned, togglePin } from '../emotes'
import { creatorName, requestNames } from '../marketplaceApi'
import { showTab } from '../nav'
import { getSelected, isFavorite, select, toggleFavorite } from '../picks'
import { openCollectionOf, openCreator } from '../shop'
import { openMarketplace } from './ItemGrid'
import { PriceTag } from './Price'
import { Btn, COLORS, rarityBg, Text } from './theme'

export function DetailsBar() {
  const item = getSelected()
  if (!item) return null
  const creator = item.creator
  if (creator) requestNames([creator])
  const name = item.name.length > 24 ? `${item.name.slice(0, 22)}..` : item.name
  const by = creator ? creatorName(creator) : ''

  return (
    <UiEntity
      uiTransform={{ width: '100%', height: 76, margin: { top: 8 }, padding: 8, flexDirection: 'row', alignItems: 'center', flexShrink: 0, borderRadius: 12 }}
      uiBackground={{ color: COLORS.surface }}
    >
      <UiEntity
        uiTransform={{ width: 60, height: 60, margin: { right: 10 }, flexShrink: 0, borderRadius: 8 }}
        uiBackground={rarityBg(item.rarity)}
      >
        <UiEntity
          uiTransform={{ width: '100%', height: '100%' }}
          uiBackground={{ textureMode: 'stretch', texture: { src: item.thumbnail } }}
        />
      </UiEntity>
      <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
        <Text value={`<b>${name}</b>`} size={16} height={26} />
        <UiEntity uiTransform={{ height: 24, flexDirection: 'row', alignItems: 'center' }}>
          <UiEntity
            uiTransform={{ height: 24, margin: { right: 10 } }}
            uiText={{ value: item.rarity, fontSize: 13, color: COLORS.muted, textAlign: 'middle-left' }}
          />
          <PriceTag item={item} />
        </UiEntity>
      </UiEntity>
      {item.kind === 'emote' ? (
        <Btn id="detail-pin" label={isPinned(item.urn) ? 'Pinned' : 'Pin'} width={80} active={isPinned(item.urn)}
          onClick={() => togglePin({ id: item.urn, name: item.name, thumbnail: item.thumbnail })} />
      ) : null}
      <Btn id="detail-heart" label={isFavorite(item.urn) ? 'Saved' : 'Favorite'} width={90} active={isFavorite(item.urn)}
        onClick={() => toggleFavorite(item)} />
      <Btn id="detail-collection" label="Collection" width={104}
        onClick={() => {
          showTab('shop')
          openCollectionOf(item)
        }} />
      {creator ? (
        <Btn id="detail-creator" label={by.length > 14 ? `${by.slice(0, 12)}..` : by} width={140}
          onClick={() => {
            showTab('shop')
            openCreator(creator)
          }} />
      ) : null}
      {item.marketPath ? (
        <Btn id="detail-buy" label={item.price !== null ? 'Buy' : 'View'} width={64} active={item.price !== null} onClick={() => openMarketplace(item.marketPath!)} />
      ) : null}
      <Btn id="detail-close" label="X" width={36} onClick={() => select(null)} />
    </UiEntity>
  )
}
