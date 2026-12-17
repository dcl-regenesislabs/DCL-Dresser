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
import { Btn, BROWSER, COLORS, hoverEvents, isHovered, RARITY, rarityBg, RarityBadge, Text } from './theme'

/** Smallest width a card can have, including its margin */
const CARD_SPACE = 190
const CARD_HEIGHT = 272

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

  const hover = isHovered(id) || isHovered(`buy-${item.urn}`)
  const rarity = RARITY[item.rarity] ?? RARITY.common
  const canBuy = (worn || hover) && item.price !== null && item.marketPath

  return (
    <UiEntity key={props.key} uiTransform={{ width: props.width, height: CARD_HEIGHT, padding: 6 }}>
      <UiEntity
        uiTransform={{
          width: '100%',
          height: '100%',
          flexDirection: 'column',
          borderRadius: 16,
          borderWidth: 2,
          borderColor: worn ? COLORS.accent : hover ? COLORS.line : COLORS.clear
        }}
        uiBackground={{ color: hover ? COLORS.hover : COLORS.surface }}
        onMouseDown={() => {
          if (fits) pick(item)
        }}
        {...hoverEvents(id)}
      >
        <UiEntity
          uiTransform={{
            width: '100%',
            height: 166,
            flexShrink: 0,
            justifyContent: 'center',
            alignItems: 'center',
            borderRadius: 14,
            borderWidth: 2,
            borderColor: rarity,
            opacity: fits ? 1 : 0.35
          }}
          uiBackground={rarityBg(item.rarity)}
        >
          <UiEntity
            uiTransform={{ width: 150, height: 150 }}
            uiBackground={{ textureMode: 'stretch', texture: { src: item.thumbnail } }}
          />
        </UiEntity>
        <UiEntity uiTransform={{ width: '100%', padding: { left: 10, right: 6, top: 6 }, flexDirection: 'column' }}>
          <Text value={`<b>${name}</b>`} size={14} height={24} />
          <UiEntity uiTransform={{ width: '100%', height: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <RarityBadge rarity={item.rarity} />
            {canBuy ? (
              <Btn id={`buy-${item.urn}`} label="BUY" width={50} height={24} fontSize={12} active
                onClick={() => openMarketplace(item.marketPath!)} />
            ) : null}
          </UiEntity>
          <UiEntity uiTransform={{ width: '100%', height: 26, flexDirection: 'row', alignItems: 'center' }}>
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
          </UiEntity>
        </UiEntity>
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
        <UiEntity key={row[0].urn} uiTransform={{ width: '100%', height: CARD_HEIGHT, flexDirection: 'row', flexShrink: 0 }}>
          {row.map((item) => (
            <Card key={item.urn} item={item} width={width} />
          ))}
        </UiEntity>
      ))}
    </UiEntity>
  )
}
