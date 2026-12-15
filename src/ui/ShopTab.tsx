// Featured picks, collections, and a store page for each creator
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { searchPlayers } from '../lookup'
import { showTab } from '../nav'
import { Collection, collectionThumbnail, Creator, creatorName } from '../marketplaceApi'
import { Paged } from '../paged'
import { getFavorites } from '../picks'
import { CatalogItem } from '../types'
import {
  canGoBack,
  collections,
  goBack,
  items,
  openCollection,
  openCreator,
  openSection,
  refresh,
  CreatorSort,
  setCreatorSort,
  setCreatorView,
  shop,
  showMoreCreators,
  toggleCreatorFilter,
  visibleCreators
} from '../shop'
import { contentWidth, ItemRows, openMarketplace } from './ItemGrid'
import { Btn, COLORS, hoverEvents, isHovered, Row, Tab, Text } from './theme'

function shorten(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length - 2)}..` : text
}

/** Loading, error, empty and "load more" states under a paged list */
function Footer(props: { list: Paged<any>; empty: string }) {
  const list = props.list
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
      {list.loading ? (
        <Text value="Loading..." muted center height={60} />
      ) : list.error ? (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
          <Text value={list.error} muted center height={50} />
          <Btn id="shop-retry" label="Try again" active onClick={() => list.more()} />
        </UiEntity>
      ) : list.items.length === 0 ? (
        <Text value={props.empty} muted center height={100} />
      ) : list.hasMore() ? (
        <Btn id="shop-more" label="Load more" width={240} onClick={() => list.more()} />
      ) : null}
    </UiEntity>
  )
}

function CollectionCards(props: { list: Collection[] }) {
  const columns = Math.max(2, Math.floor(contentWidth() / 280))
  const width: `${number}%` = `${100 / columns}%`
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', flexShrink: 0 }}>
      {props.list.map((collection) => {
        const id = `collection-${collection.contractAddress}`
        return (
          <UiEntity key={collection.contractAddress} uiTransform={{ width, height: 112, padding: 5 }}>
            <UiEntity
              uiTransform={{ width: '100%', height: '100%', padding: 8, flexDirection: 'row', alignItems: 'center', borderRadius: 12 }}
              uiBackground={{ color: isHovered(id) ? COLORS.hover : COLORS.surface }}
              onMouseDown={() => openCollection(collection)}
              {...hoverEvents(id)}
            >
              <UiEntity
                uiTransform={{ width: 80, height: 80, margin: { right: 10 }, flexShrink: 0 }}
                uiBackground={{ textureMode: 'stretch', texture: { src: collectionThumbnail(collection.contractAddress) } }}
              />
              <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
                <Text value={shorten(collection.name, 20)} size={15} height={28} />
                <Text value={`${collection.size} items`} size={13} muted height={22} />
              </UiEntity>
            </UiEntity>
          </UiEntity>
        )
      })}
    </UiEntity>
  )
}

function Face(props: { address: string; size: number }) {
  return (
    <UiEntity
      uiTransform={{ width: props.size, height: props.size, margin: { right: 12 }, flexShrink: 0, borderRadius: props.size / 2 }}
      uiBackground={{ textureMode: 'stretch', avatarTexture: { userId: props.address } }}
    />
  )
}

function ago(time: number): string {
  const days = Math.floor((Date.now() - time) / 86400000)
  if (days < 1) return 'today'
  if (days < 31) return `${days} ${days === 1 ? 'day' : 'days'} ago`
  const months = Math.floor(days / 30)
  return months < 12 ? `${months} ${months === 1 ? 'month' : 'months'} ago` : `${Math.floor(months / 12)}y ago`
}

function CreatorCards(props: { list: Creator[] }) {
  const columns = Math.max(2, Math.floor(contentWidth() / 300))
  const width: `${number}%` = `${100 / columns}%`
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', flexShrink: 0 }}>
      {props.list.map((creator) => {
        const { address } = creator
        const id = `creator-${address}`
        const line = creator.sales ? `${creator.sales} sales this month` : creator.latest ? `Listed ${ago(creator.latest)}` : ''
        return (
          <UiEntity key={address} uiTransform={{ width, height: 100, padding: 5 }}>
            <UiEntity
              uiTransform={{ width: '100%', height: '100%', padding: 8, flexDirection: 'row', alignItems: 'center', borderRadius: 12 }}
              uiBackground={{ color: isHovered(id) ? COLORS.hover : COLORS.surface }}
              onMouseDown={() => openCreator(address)}
              {...hoverEvents(id)}
            >
              <Face address={address} size={64} />
              <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
                <Text value={shorten(creatorName(address), 18)} size={17} height={28} />
                <Text value={creator.note} size={12} muted height={20} />
                <Text value={line} size={12} muted height={20} />
              </UiEntity>
            </UiEntity>
          </UiEntity>
        )
      })}
    </UiEntity>
  )
}

const SORTS: Array<[CreatorSort, string]> = [
  ['sales', 'Most sales'],
  ['collections', 'Most collections'],
  ['newest', 'Newest listing'],
  ['name', 'A to Z']
]

function CreatorsPage() {
  const all = visibleCreators()
  const shown = all.slice(0, shop.creatorLimit)
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
      <Row height={50}>
        {SORTS.map(([sort, label]) => (
          <Tab key={sort} id={`creator-sort-${sort}`} label={label} size={16} active={shop.creatorSort === sort}
            onClick={() => setCreatorSort(sort)} />
        ))}
      </Row>
      <Row height={50}>
        <Btn id="filter-sold" label="Sold this month" width={190} active={shop.soldRecently} onClick={() => toggleCreatorFilter('soldRecently')} />
        <Btn id="filter-big" label="5+ collections" width={170} active={shop.bigCatalog} onClick={() => toggleCreatorFilter('bigCatalog')} />
        <Btn id="filter-named" label="Has a name" width={150} active={shop.namedOnly} onClick={() => toggleCreatorFilter('namedOnly')} />
      </Row>
      {shop.creatorsLoading ? (
        <Text value="Loading every creator, this takes a few seconds..." muted center height={80} />
      ) : shop.creatorsError ? (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
          <Text value={shop.creatorsError} muted center height={50} />
          <Btn id="creators-retry" label="Try again" active onClick={refresh} />
        </UiEntity>
      ) : (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
          <Text value={`${all.length} creators${shop.search ? ` matching "${shop.search}"` : ''}`} size={16} muted height={32} />
          <CreatorCards list={shown} />
          {all.length === 0 ? <Text value="No creators found. Try a name, a NAME or a wallet address." muted center height={100} /> : null}
          {all.length > shown.length ? (
            <UiEntity uiTransform={{ width: '100%', alignItems: 'center', flexShrink: 0 }}>
              <Btn id="creators-more" label="Show more" width={240} onClick={showMoreCreators} />
            </UiEntity>
          ) : null}
        </UiEntity>
      )}
    </UiEntity>
  )
}

function CreatorHeader(props: { address: string; view: 'collections' | 'items' }) {
  const store = shop.store
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
      {store?.cover ? (
        <UiEntity
          uiTransform={{ width: '100%', height: 130, flexShrink: 0, margin: { bottom: 8 } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: store.cover } }}
        />
      ) : null}
      <Row height={64}>
        <Face address={props.address} size={56} />
        <UiEntity uiTransform={{ flexGrow: 1 }}>
          <Text value={`<b>${creatorName(props.address)}</b>`} size={24} height={40} />
        </UiEntity>
        <Btn id="creator-look" label="Their look" width={120}
          onClick={() => {
            showTab('players')
            searchPlayers(props.address)
          }} />
        <Btn id="creator-web" label="Marketplace" width={130}
          onClick={() => openMarketplace(`/accounts/${props.address}`)} />
      </Row>
      {store?.description ? <Text value={shorten(store.description, 110)} size={14} muted height={30} /> : null}
      <Row height={44}>
        <Tab id="creator-collections" label="Collections" size={17} active={props.view === 'collections'}
          onClick={() => setCreatorView('collections')} />
        <Tab id="creator-items" label="All items" size={17} active={props.view === 'items'}
          onClick={() => setCreatorView('items')} />
      </Row>
    </UiEntity>
  )
}

/** A titled block on the Featured page, hidden until it has something */
function Section(props: { title: string; items?: CatalogItem[]; collections?: Collection[] }) {
  const count = props.items?.length ?? props.collections?.length ?? 0
  if (count === 0) return null
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
      <Text value={`<b>${props.title}</b>`} size={19} height={40} />
      {props.items ? <ItemRows items={props.items} /> : <CollectionCards list={props.collections!} />}
    </UiEntity>
  )
}

function Body() {
  const page = shop.page
  switch (page.type) {
    case 'featured':
      return (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
          {shop.trending.length + shop.bestWearables.length === 0 ? <Text value="Loading..." muted center height={60} /> : null}
          <Section title="Trending now" items={shop.trending} />
          <Section title="Hot collections" collections={shop.hot} />
          <Section title="Most bought this month" items={shop.bestWearables} />
          <Section title="Popular emotes" items={shop.bestEmotes} />
          <Section title="Just listed collections" collections={shop.newest} />
        </UiEntity>
      )
    case 'favorites':
      return (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
          {getFavorites().length === 0 ? (
            <Text value="Click an item, then Favorite. They are kept until you leave." muted center height={100} />
          ) : null}
          <ItemRows items={getFavorites()} />
        </UiEntity>
      )
    case 'collections': {
      const matches = shop.search ? visibleCreators().slice(0, 4) : []
      return (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
          {shop.search && matches.length > 0 ? (
            <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
              <Text value={`Creators matching "${shop.search}"`} size={18} height={36} />
              <CreatorCards list={matches} />
              <Text value="Collections" size={18} height={36} />
            </UiEntity>
          ) : null}
          <CollectionCards list={collections.items} />
          <Footer list={collections} empty="No collections found." />
        </UiEntity>
      )
    }
    case 'creators':
      return <CreatorsPage />
    case 'collection':
      return (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
          <Row height={50}>
            <UiEntity uiTransform={{ flexGrow: 1 }}>
              <Text value={`<b>${shorten(page.collection.name, 34)}</b>`} size={22} height={40} />
            </UiEntity>
            <Btn id="by-creator" label={`By ${shorten(creatorName(page.collection.creator), 16)}`} width={220}
              onClick={() => openCreator(page.collection.creator)} />
          </Row>
          <ItemRows items={items.items} />
          <Footer list={items} empty="Nothing to try on in this collection." />
        </UiEntity>
      )
    case 'creator':
      return (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
          <CreatorHeader address={page.address} view={page.view} />
          {page.view === 'collections' ? <CollectionCards list={collections.items} /> : <ItemRows items={items.items} />}
          <Footer list={page.view === 'collections' ? collections : items} empty="Nothing published yet." />
        </UiEntity>
      )
  }
}

/** Keeps the scroll position per page, and starts at the top on a new one */
function scrollKey(): string {
  const page = shop.page
  if (page.type === 'collection') return `shop-${page.collection.contractAddress}`
  if (page.type === 'creator') return `shop-${page.address}-${page.view}`
  return `shop-${page.type}-${shop.search}`
}

export function ShopTab() {
  const section = shop.page.type
  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexDirection: 'column' }}>
      <Row height={44}>
        {canGoBack() ? <Btn id="back" label="< Back" width={90} height={34} onClick={goBack} /> : null}
        <Tab id="shop-featured" label="Featured" size={17} active={section === 'featured'}
          onClick={() => openSection('featured')} />
        <Tab id="shop-collections" label="Collections" size={17} active={section === 'collections' || section === 'collection'}
          onClick={() => openSection('collections')} />
        <Tab id="shop-creators" label="Creators" size={17} active={section === 'creators' || section === 'creator'}
          onClick={() => openSection('creators')} />
        <Tab id="shop-favorites" label="Favorites" size={17} active={section === 'favorites'}
          onClick={() => openSection('favorites')} />
      </Row>
      <UiEntity
        key={scrollKey()}
        uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}
      >
        <Body />
      </UiEntity>
    </UiEntity>
  )
}
