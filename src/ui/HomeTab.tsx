// The front page: a spotlight item, round shortcuts, and shelves you can try things from
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { executeTask } from '@dcl/sdk/ecs'
import { CATEGORY_GROUPS } from '../catalog'
import { playingEmote } from '../emotes'
import { CatalogQuery, creatorName, fetchCatalog } from '../marketplaceApi'
import { showCatalog, showTab } from '../nav'
import { isWearing } from '../outfit'
import { openCollectionOf, openCreator, openSection, requestHome, shop } from '../shop'
import { CatalogItem } from '../types'
import { columnCount, fitsBody, ItemRows, pick } from './ItemGrid'
import { PriceTag } from './Price'
import { Btn, COLORS, hoverEvents, isHovered, RARITY, Text } from './theme'

/** How long each spotlight item stays up */
const SPOTLIGHT_MS = 7000

interface Shortcut {
  label: string
  group: string
  category: string
  query: Partial<CatalogQuery>
}

const SHORTCUTS: Shortcut[] = [
  { label: 'Hair', group: 'Head', category: 'hair', query: { kind: 'wearable', category: 'hair' } },
  { label: 'Tops', group: 'Clothing', category: 'upper_body', query: { kind: 'wearable', category: 'upper_body' } },
  { label: 'Bottoms', group: 'Clothing', category: 'lower_body', query: { kind: 'wearable', category: 'lower_body' } },
  { label: 'Shoes', group: 'Clothing', category: 'feet', query: { kind: 'wearable', category: 'feet' } },
  { label: 'Hats', group: 'Accessories', category: 'hat', query: { kind: 'wearable', category: 'hat' } },
  { label: 'Eyewear', group: 'Accessories', category: 'eyewear', query: { kind: 'wearable', category: 'eyewear' } },
  { label: 'Emotes', group: 'Emotes', category: 'all', query: { kind: 'emote', category: 'all' } }
]

/** Shortcut pictures, loaded the first time the page is drawn */
const pictures: Record<string, string> = {}
let requested = false
let spotlight = 0
let spotlightSince = 0

function load(): void {
  requested = true
  requestHome()
  for (const shortcut of SHORTCUTS) {
    executeTask(async () => {
      try {
        const result = await fetchCatalog({ ...shortcut.query, page: 0, pageSize: 1, sort: 'recently_sold' })
        if (result.items[0]) pictures[shortcut.label] = result.items[0].thumbnail
      } catch (error) {
        console.error('[home] no picture for', shortcut.label, error)
      }
    })
  }
}

/** The item on show. It moves on by itself, but holds still while the pointer is on it. */
function spotlightItem(items: CatalogItem[]): CatalogItem {
  const now = Date.now()
  if (isHovered('spotlight') || isHovered('spot-try')) spotlightSince = now
  else if (now - spotlightSince > SPOTLIGHT_MS) {
    spotlight++
    spotlightSince = now
  }
  return items[spotlight % items.length]
}

function step(by: number, count: number): void {
  spotlight = (spotlight + by + count) % count
  spotlightSince = Date.now()
}

function Spotlight() {
  const items = shop.trending.filter(fitsBody).slice(0, 6)
  if (items.length === 0) {
    return <Text value="Finding what's trending..." muted center height={230} />
  }
  const item = spotlightItem(items)
  const on = item.kind === 'emote' ? playingEmote() === item.urn : isWearing(item.urn)
  const action = item.kind === 'emote' ? (on ? 'Playing' : 'Play it') : on ? 'Take off' : 'Try it on'

  return (
    <UiEntity
      uiTransform={{ width: '100%', height: 230, padding: 14, flexDirection: 'row', flexShrink: 0, borderRadius: 18 }}
      uiBackground={{ color: COLORS.surface }}
      {...hoverEvents('spotlight')}
    >
      <UiEntity
        uiTransform={{ width: 202, height: 202, margin: { right: 22 }, flexShrink: 0, borderRadius: 101 }}
        uiBackground={{ color: RARITY[item.rarity] ?? RARITY.common }}
      >
        <UiEntity
          uiTransform={{ width: '100%', height: '100%' }}
          uiBackground={{ textureMode: 'stretch', texture: { src: item.thumbnail } }}
        />
      </UiEntity>
      <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column', justifyContent: 'center' }}>
        <UiEntity
          uiTransform={{ width: '100%', height: 24 }}
          uiText={{ value: '<b>TRENDING NOW</b>', fontSize: 14, color: COLORS.accent, textAlign: 'middle-left' }}
        />
        <Text value={`<b>${item.name.slice(0, 32)}</b>`} size={28} height={46} />
        <UiEntity uiTransform={{ height: 30, flexDirection: 'row', alignItems: 'center' }}>
          <UiEntity
            uiTransform={{ height: 30, margin: { right: 10 } }}
            uiText={{ value: `${item.rarity} ${item.kind}`, fontSize: 15, color: COLORS.muted, textAlign: 'middle-left' }}
          />
          <PriceTag item={item} size={15} />
        </UiEntity>
        <UiEntity uiTransform={{ width: '100%', height: 52, flexDirection: 'row', margin: { top: 12 } }}>
          <Btn id="spot-try" label={action} width={150} height={46} fontSize={18} active onClick={() => pick(item)} />
          <Btn id="spot-collection" label="Collection" width={120} height={46}
            onClick={() => {
              showTab('shop')
              openCollectionOf(item)
            }} />
          <Btn id="spot-previous" label="<" width={46} height={46} onClick={() => step(-1, items.length)} />
          <Btn id="spot-next" label=">" width={46} height={46} onClick={() => step(1, items.length)} />
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}

/** A round button with a picture and a caption under it */
function Bubble(props: { key?: string; id: string; label: string; picture?: string; face?: string; onClick: () => void }) {
  return (
    <UiEntity
      key={props.key}
      uiTransform={{ flexGrow: 1, flexBasis: 0, height: 112, flexDirection: 'column', alignItems: 'center' }}
      onMouseDown={props.onClick}
      {...hoverEvents(props.id)}
    >
      <UiEntity
        uiTransform={{
          width: 84,
          height: 84,
          flexShrink: 0,
          borderRadius: 42,
          borderWidth: 3,
          borderColor: isHovered(props.id) ? COLORS.accent : COLORS.line
        }}
        uiBackground={{ color: COLORS.surface }}
      >
        <UiEntity
          uiTransform={{ width: '100%', height: '100%', borderRadius: 42 }}
          uiBackground={
            props.face
              ? { textureMode: 'stretch', avatarTexture: { userId: props.face } }
              : props.picture
              ? { textureMode: 'stretch', texture: { src: props.picture } }
              : { color: COLORS.clear }
          }
        />
      </UiEntity>
      <Text value={props.label} size={14} center height={24} />
    </UiEntity>
  )
}

function Heading(props: { title: string; id: string; onAll: () => void }) {
  return (
    <UiEntity uiTransform={{ width: '100%', height: 44, flexDirection: 'row', alignItems: 'center', flexShrink: 0, margin: { top: 12 } }}>
      <UiEntity uiTransform={{ flexGrow: 1 }}>
        <Text value={`<b>${props.title}</b>`} size={20} height={36} />
      </UiEntity>
      <Btn id={props.id} label="See all" width={96} height={32} fontSize={14} onClick={props.onAll} />
    </UiEntity>
  )
}

function seeAll(section: 'featured' | 'creators' | 'favorites'): void {
  showTab('shop')
  openSection(section)
}

export function HomeTab() {
  if (!requested) load()
  const columns = columnCount()
  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}>
      <Spotlight />

      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', flexShrink: 0, margin: { top: 16 } }}>
        {SHORTCUTS.map((shortcut) => (
          <Bubble key={shortcut.label} id={`short-${shortcut.label}`} label={shortcut.label} picture={pictures[shortcut.label]}
            onClick={() => showCatalog(CATEGORY_GROUPS.findIndex((g) => g.label === shortcut.group), shortcut.category)} />
        ))}
      </UiEntity>

      <Heading id="all-bought" title="Most bought this month" onAll={() => seeAll('featured')} />
      <ItemRows items={shop.bestWearables.slice(0, columns)} />

      <Heading id="all-emotes" title="Moves people love" onAll={() => showCatalog(CATEGORY_GROUPS.findIndex((g) => g.label === 'Emotes'), 'all')} />
      <ItemRows items={shop.bestEmotes.slice(0, columns)} />

      <Heading id="all-creators" title="Creators on a roll" onAll={() => seeAll('creators')} />
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', flexShrink: 0 }}>
        {shop.topCreators.slice(0, 6).map((creator) => (
          <Bubble key={creator.address} id={`home-${creator.address}`} label={creatorName(creator.address).slice(0, 14)}
            face={creator.address}
            onClick={() => {
              showTab('shop')
              openCreator(creator.address)
            }} />
        ))}
      </UiEntity>
    </UiEntity>
  )
}
