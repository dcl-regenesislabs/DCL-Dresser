import ReactEcs, { Input, UiEntity } from '@dcl/sdk/react-ecs'
import { engine, executeTask, UiCanvasInformation } from '@dcl/sdk/ecs'
import { openExternalUrl } from '~system/RestrictedActions'
import { catalog, CATEGORY_GROUPS, filterCatalog, hasMore, loadMore } from '../catalog'
import { MARKETPLACE_WEB, SortOption } from '../marketplaceApi'
import { BODY_MALE, getLook, isWearing, toggleItem } from '../outfit'
import { CatalogItem } from '../types'
import { Btn, BROWSER, COLORS, hoverEvents, isHovered, RARITY, Row, Tab, Text } from './theme'

const SORTS: Array<[SortOption, string]> = [
  ['newest', 'Newest'],
  ['cheapest', 'Cheapest'],
  ['recently_sold', 'Trending']
]

/** Smallest width a card can have, including its margin */
const CARD_SPACE = 172

let searchTimer: number | undefined

function onSearchTyped(value: string): void {
  if (value.trim() === catalog.search) return
  if (searchTimer !== undefined) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => filterCatalog({ search: value.trim() }), 600) as unknown as number
}

export function openMarketplace(path: string): void {
  executeTask(async () => {
    await openExternalUrl({ url: MARKETPLACE_WEB + path })
  })
}

function priceLabel(price: number | null): string {
  if (price === null) return 'Not for sale'
  if (price === 0) return 'Free'
  if (price >= 1e6) return `${Math.round(price / 1e5) / 10}M MANA`
  if (price >= 1e4) return `${Math.round(price / 100) / 10}K MANA`
  return `${price < 10 ? Math.round(price * 100) / 100 : Math.round(price)} MANA`
}

function fitsBody(item: CatalogItem): boolean {
  const shape = getLook()?.bodyShape
  if (!shape || item.bodyShapes.length === 0) return true
  return item.bodyShapes.includes(shape === BODY_MALE ? 'BaseMale' : 'BaseFemale')
}

/** How many cards fit across the browser on this window */
function columnCount(): number {
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  const width = canvas?.width || 1920
  const scale = Math.min(width / 1920, (canvas?.height || 1080) / 1080)
  const gridWidth = width / scale - BROWSER.left - BROWSER.right - 56
  return Math.max(3, Math.floor(gridWidth / CARD_SPACE))
}

function Card(props: { key?: string; item: CatalogItem; width: `${number}%` }) {
  const item = props.item
  const worn = isWearing(item.urn)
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
          if (fits) toggleItem(item)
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
        <UiEntity
          uiTransform={{ width: 100, height: 24 }}
          uiText={{
            value: fits ? priceLabel(item.price) : item.bodyShapes[0] === 'BaseMale' ? 'Body A only' : 'Body B only',
            fontSize: 13,
            color: COLORS.muted,
            textAlign: 'middle-left'
          }}
        />
        {worn && item.price !== null && item.marketPath ? (
          <Btn id={`buy-${item.urn}`} label="Buy" width={48} height={22} fontSize={12} active
            onClick={() => openMarketplace(item.marketPath!)} />
        ) : null}
      </UiEntity>
    </UiEntity>
  )
}

function rows(items: CatalogItem[], columns: number): CatalogItem[][] {
  const result: CatalogItem[][] = []
  for (let i = 0; i < items.length; i += columns) result.push(items.slice(i, i + columns))
  return result
}

export function CatalogTab() {
  const group = CATEGORY_GROUPS[catalog.group]
  const columns = columnCount()
  const width: `${number}%` = `${100 / columns}%`

  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexDirection: 'column' }}>
      <Row height={44}>
        {group.categories.map(([value, label]) => (
          <Tab key={value} id={`cat-${value}`} label={label} size={17} active={catalog.category === value}
            onClick={() => filterCatalog({ category: value })} />
        ))}
      </Row>

      <UiEntity
        key={`grid-${catalog.category}-${catalog.sort}-${catalog.onSaleOnly}-${catalog.search}`}
        uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}
      >
        {rows(catalog.items, columns).map((row) => (
          <UiEntity key={row[0].urn} uiTransform={{ width: '100%', height: 222, flexDirection: 'row', flexShrink: 0 }}>
            {row.map((item) => (
              <Card key={item.urn} item={item} width={width} />
            ))}
          </UiEntity>
        ))}
        {catalog.loading ? (
          <Text value="Loading..." muted center height={60} />
        ) : catalog.error ? (
          <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
            <Text value={catalog.error} muted center height={50} />
            <Btn id="retry" label="Try again" onClick={loadMore} active />
          </UiEntity>
        ) : catalog.items.length === 0 ? (
          <Text value="Nothing found." muted center height={100} />
        ) : hasMore() ? (
          <UiEntity uiTransform={{ width: '100%', height: 56, justifyContent: 'center', flexShrink: 0 }}>
            <Btn id="more" label="Load more" width={240} onClick={loadMore} />
          </UiEntity>
        ) : null}
      </UiEntity>

      <Row height={50}>
        {SORTS.map(([value, label]) => (
          <Btn key={value} id={`sort-${value}`} label={label} width={110} height={36} fontSize={14}
            active={catalog.sort === value} onClick={() => filterCatalog({ sort: value })} />
        ))}
        <Btn id="on-sale" label="On sale only" width={130} height={36} fontSize={14} active={catalog.onSaleOnly}
          onClick={() => filterCatalog({ onSaleOnly: !catalog.onSaleOnly })} />
        <UiEntity
          uiTransform={{ flexGrow: 1, height: 36 }}
          uiText={{ value: `${catalog.total} items`, fontSize: 14, color: COLORS.muted, textAlign: 'middle-right' }}
        />
      </Row>
    </UiEntity>
  )
}

export function SearchBox() {
  return (
    <UiEntity uiTransform={{ flexGrow: 1, height: 48, flexDirection: 'row' }}>
      {/* Pressing Enter empties the field, so the current search shows as its placeholder */}
      <Input
        uiTransform={{ flexGrow: 1, height: 48, borderRadius: 12 }}
        uiBackground={{ color: COLORS.surface }}
        placeholder={catalog.search || 'Search..'}
        placeholderColor={catalog.search ? COLORS.text : COLORS.muted}
        color={COLORS.text}
        fontSize={22}
        onChange={onSearchTyped}
        onSubmit={(value) => filterCatalog({ search: value.trim() })}
      />
      {catalog.search ? (
        <Btn id="clear-search" label="Clear" width={90} height={42} onClick={() => filterCatalog({ search: '' })} />
      ) : null}
    </UiEntity>
  )
}
