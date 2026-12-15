// Cards for wearables and emotes, laid out in rows that fit the window
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { engine, executeTask, UiCanvasInformation } from '@dcl/sdk/ecs'
import { openExternalUrl } from '~system/RestrictedActions'
import { PriceTag } from './Price'
import { playEmote, playingEmote, stopPlaying } from '../emotes'
import { MARKETPLACE_WEB } from '../marketplaceApi'
import { BODY_MALE, getLook, isWearing, toggleItem } from '../outfit'
import { select } from '../picks'
import { CatalogItem } from '../types'
import { Btn, BROWSER, COLORS, hoverEvents, isHovered, RARITY, Text } from './theme'

/** Smallest width a card can have, including its margin */
const CARD_SPACE = 172

export function openMarketplace(path: string): void {
  executeTask(async () => {
    await openExternalUrl({ url: MARKETPLACE_WEB + path })
  })
}


export function fitsBody(item: CatalogItem): boolean {
  const shape = getLook()?.bodyShape
  if (!shape || item.bodyShapes.length === 0) return true
  return item.bodyShapes.includes(shape === BODY_MALE ? 'BaseMale' : 'BaseFemale')
}

/** Width of the browser's content in virtual pixels */
export function contentWidth(): number {
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  const width = canvas?.width || 1920
  const scale = Math.min(width / 1920, (canvas?.height || 1080) / 1080)
  return width / scale - BROWSER.left - BROWSER.right - 56
}

/** Wearables go on and off. Emotes play, and a looping one stops on a second click. */
export function pick(item: CatalogItem): void {
  select(item)
  if (item.kind === 'wearable') toggleItem(item)
  else if (item.loop && playingEmote() === item.urn) stopPlaying()
  else playEmote(item.urn, { name: item.name, thumbnail: item.thumbnail })
}

function Card(props: { key?: string; item: CatalogItem; width: `${number}%` }) {
  const item = props.item
  const worn = item.kind === 'emote' ? playingEmote() === item.urn : isWearing(item.urn)
  const fits = fitsBody(item)
  const id = `card-${item.urn}`
  const name = item.name.length > 19 ? `${item.name.slice(0, 17)}..` : item.name

  return (
    <UiEntity key={props.key} uiTransform={{ width: props.width, height: 222, padding: 5, flexDirection: 'column' }}>
      <UiEntity
        uiTransform={{
          width: '100%',
          height: 166,
          justifyContent: 'center',
          alignItems: 'center',
          borderRadius: 14,
          borderWidth: 3,
          borderColor: worn ? COLORS.accent : isHovered(id) ? COLORS.line : COLORS.clear
        }}
        uiBackground={{ color: isHovered(id) ? COLORS.hover : COLORS.surface }}
        onMouseDown={() => {
          if (fits) pick(item)
        }}
        {...hoverEvents(id)}
      >
        <UiEntity
          uiTransform={{ width: 136, height: 136, borderRadius: 12, opacity: fits ? 1 : 0.3 }}
          uiBackground={{ color: RARITY[item.rarity] ?? RARITY.common }}
        >
          <UiEntity
            uiTransform={{ width: '100%', height: '100%' }}
            uiBackground={{ textureMode: 'stretch', texture: { src: item.thumbnail } }}
          />
        </UiEntity>
      </UiEntity>
      <Text value={name} size={14} height={22} />
      <UiEntity uiTransform={{ width: '100%', height: 24, flexDirection: 'row', justifyContent: 'space-between' }}>
        {fits ? (
          <PriceTag item={item} />
        ) : (
          <UiEntity
            uiTransform={{ width: 100, height: 24 }}
            uiText={{
              value: item.bodyShapes[0] === 'BaseMale' ? 'Body A only' : 'Body B only',
              fontSize: 13,
              color: COLORS.muted,
              textAlign: 'middle-left'
            }}
          />
        )}
        {worn && item.price !== null && item.marketPath ? (
          <Btn id={`buy-${item.urn}`} label="Buy" width={48} height={22} fontSize={12} active
            onClick={() => openMarketplace(item.marketPath!)} />
        ) : null}
      </UiEntity>
    </UiEntity>
  )
}

function chunk<T>(list: T[], size: number): T[][] {
  const result: T[][] = []
  for (let i = 0; i < list.length; i += size) result.push(list.slice(i, i + size))
  return result
}

export function columnCount(): number {
  return Math.max(3, Math.floor(contentWidth() / CARD_SPACE))
}

export function ItemRows(props: { items: CatalogItem[] }) {
  const columns = columnCount()
  const width: `${number}%` = `${100 / columns}%`
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
      {chunk(props.items, columns).map((row) => (
        <UiEntity key={row[0].urn} uiTransform={{ width: '100%', height: 222, flexDirection: 'row', flexShrink: 0 }}>
          {row.map((item) => (
            <Card key={item.urn} item={item} width={width} />
          ))}
        </UiEntity>
      ))}
    </UiEntity>
  )
}
