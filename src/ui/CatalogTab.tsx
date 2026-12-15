import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { BASIC_EMOTES, catalog, CATEGORY_GROUPS, filterCatalog, hasMore, loadMore, PRICE_RANGES } from '../catalog'
import { stopPlaying } from '../emotes'
import { SortOption } from '../marketplaceApi'
import { BasicEmotes } from './EmotesTab'
import { ItemRows } from './ItemGrid'
import { Btn, COLORS, RARITY, Row, Tab, Text } from './theme'

const SORTS: Array<[SortOption, string]> = [
  ['newest', 'Newest'],
  ['cheapest', 'Cheapest'],
  ['recently_sold', 'Trending'],
  ['recently_listed', 'Just listed']
]

let filtersOpen = false

export function CatalogTab() {
  const group = CATEGORY_GROUPS[catalog.group]

  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexDirection: 'column' }}>
      <Row height={44}>
        {group.categories.map(([value, label]) => (
          <Tab key={value} id={`cat-${value}`} label={label} size={17} active={catalog.category === value}
            onClick={() => filterCatalog({ category: value })} />
        ))}
      </Row>

      <UiEntity
        key={`grid-${catalog.category}-${catalog.sort}-${catalog.onSaleOnly}-${catalog.search}-${catalog.rarity}-${catalog.price}`}
        uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}
      >
        <ItemRows items={catalog.items} />
        {catalog.category === BASIC_EMOTES ? (
          <BasicEmotes />
        ) : catalog.loading ? (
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

      {filtersOpen ? <Filters /> : null}
      {catalog.category === BASIC_EMOTES ? null : (
        <Row height={50}>
          {SORTS.map(([value, label]) => (
            <Btn key={value} id={`sort-${value}`} label={label} width={104} height={36} fontSize={14}
              active={catalog.sort === value} onClick={() => filterCatalog({ sort: value })} />
          ))}
          <Btn id="on-sale" label="On sale" width={84} height={36} fontSize={14} active={catalog.onSaleOnly}
            onClick={() => filterCatalog({ onSaleOnly: !catalog.onSaleOnly })} />
          <Btn id="filters" label={filterLabel()} width={96} height={36} fontSize={14} active={filtersOpen}
            onClick={() => {
              filtersOpen = !filtersOpen
            }} />
          {isEmoteTab() ? <Btn id="stop-emote" label="Stop" width={64} height={36} fontSize={14} onClick={stopPlaying} /> : null}
          <UiEntity
            uiTransform={{ flexGrow: 1, height: 36 }}
            uiText={{ value: `${catalog.total} items`, fontSize: 14, color: COLORS.muted, textAlign: 'middle-right' }}
          />
        </Row>
      )}
    </UiEntity>
  )
}

function isEmoteTab(): boolean {
  return CATEGORY_GROUPS[catalog.group].kind === 'emote'
}

function filterLabel(): string {
  const count = (catalog.rarity ? 1 : 0) + (catalog.price ? 1 : 0)
  return count ? `Filters (${count})` : 'Filters'
}

function Filters() {
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
      <Row height={40}>
        {['', ...Object.keys(RARITY)].map((rarity) => (
          <Btn key={`rarity-${rarity}`} id={`rarity-${rarity}`} label={rarity ? rarity[0].toUpperCase() + rarity.slice(1) : 'All'}
            width={rarity ? 90 : 56} height={32} fontSize={13} active={catalog.rarity === rarity}
            onClick={() => filterCatalog({ rarity })} />
        ))}
      </Row>
      <Row height={40}>
        <UiEntity
          uiTransform={{ width: 110, height: 32 }}
          uiText={{ value: 'Price in MANA', fontSize: 13, color: COLORS.muted, textAlign: 'middle-left' }}
        />
        {PRICE_RANGES.map((range, index) => (
          <Btn key={range.label} id={`price-${index}`} label={range.label} width={100} height={32} fontSize={13}
            active={catalog.price === index} onClick={() => filterCatalog({ price: index })} />
        ))}
      </Row>
    </UiEntity>
  )
}
