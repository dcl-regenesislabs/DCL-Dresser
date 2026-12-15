import ReactEcs, { Input, UiEntity } from '@dcl/sdk/react-ecs'
import { catalog, filterCatalog } from '../catalog'
import { nav, showTab } from '../nav'
import { lookup, searchPlayers } from '../lookup'
import { searchShop, shop } from '../shop'
import { Btn, COLORS } from './theme'

let searchTimer: number | undefined

/** On the Shop tab this searches collections or creators, everywhere else it searches items */
function current(): string {
  if (nav.tab === 'players') return lookup.query
  return nav.tab === 'shop' ? shop.search : catalog.search
}

function hint(): string {
  if (nav.tab === 'players') return 'Find any player by wallet address or name..'
  if (nav.tab !== 'shop') return 'Search, or paste an item link..'
  return shop.page.type === 'creators' ? 'Search all creators by name or address..' : 'Search collections and creators..'
}

function search(value: string): void {
  if (searchTimer !== undefined) clearTimeout(searchTimer)
  if (nav.tab === 'players') searchPlayers(value)
  else if (nav.tab === 'shop') searchShop(value)
  else {
    showTab('catalog')
    filterCatalog({ search: value })
  }
}

function onTyped(value: string): void {
  if (searchTimer !== undefined) clearTimeout(searchTimer)
  if (value.trim() === current()) return
  searchTimer = setTimeout(() => search(value.trim()), 600) as unknown as number
}

export function SearchBox() {
  return (
    <UiEntity uiTransform={{ flexGrow: 1, height: 48, flexDirection: 'row' }}>
      {/* Pressing Enter empties the field, so the current search shows as its placeholder */}
      <Input
        key={`search-${nav.tab === 'shop' || nav.tab === 'players' ? nav.tab : 'items'}`}
        uiTransform={{ flexGrow: 1, height: 48, borderRadius: 12 }}
        uiBackground={{ color: COLORS.surface }}
        placeholder={current() || hint()}
        placeholderColor={current() ? COLORS.text : COLORS.muted}
        color={COLORS.text}
        fontSize={22}
        onChange={onTyped}
        onSubmit={(value) => search(value.trim())}
      />
      {current() ? <Btn id="clear-search" label="Clear" width={90} height={42} onClick={() => search('')} /> : null}
    </UiEntity>
  )
}
