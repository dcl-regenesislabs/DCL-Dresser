import { select } from './picks'
import { fetchCatalog } from './marketplaceApi'
import { Worn } from './types'
import ReactEcs, { ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { engine, InputModifier, executeTask } from '@dcl/sdk/ecs'
import { catalog, CATEGORY_GROUPS, filterCatalog } from './catalog'
import { setMirror } from './mirrorCamera'
import { nav, showCatalog, showTab, TabId } from './nav'
import { inPhotoMode, setPhotoMode } from './share'
import { openCreator, openSection, requestHome, shop } from './shop'
import { contest } from './vote/client'
import { AvatarColumn } from './ui/AvatarColumn'
import { BodyTab } from './ui/BodyTab'
import { CatalogTab } from './ui/CatalogTab'
import { ShareDialog } from './ui/ShareDialog'
import { Hud } from './ui/Hud'
import { DetailsBar } from './ui/DetailsBar'
import { HomeTab } from './ui/HomeTab'
import { PlayersTab } from './ui/PlayersTab'
import { SavedTab } from './ui/SavedTab'
import { SearchBox } from './ui/SearchBox'
import { VoteUi } from './vote/VoteUi'
import { ShopTab } from './ui/ShopTab'
import { BROWSER, Btn, COLORS, hoverEvents, isHovered, PANEL_BG, Row, Tab, Text } from './ui/theme'

const VIEWS = { home: HomeTab, catalog: CatalogTab, shop: ShopTab, body: BodyTab, outfits: SavedTab, players: PlayersTab }

/** Tabs after the catalog's own category groups */
const OTHER_TABS: Array<[TabId, string]> = [
  ['shop', 'Shop'],
  ['body', 'Body'],
  ['outfits', 'Outfits'],
  ['players', 'Players']
]

/** Whether the Shop tab has loaded its first page */
let shopVisited = false

let open = false
/** The tips card shows when you enter the scene, until it is dismissed */
let tipsSeen = false

function Tips() {
  const lines: Array<[string, string]> = [
    ['Dress up', 'Try on anything from the Marketplace, even if you don\'t own it yet'],
    ['Explore looks', 'Click a mannequin or someone walking by to try on their outfit'],
    ['Save your outfits', 'Hit Save on a look you like and switch back to it in one click'],
    ['Buy it in seconds', 'See what each piece costs and hit Buy to get it on the Marketplace'],
    ['Compete', 'Every day has a theme. Put your best outfit on a pedestal in the square'],
    ['Vote', 'You get 5 votes a day. The top outfit at midnight UTC gets the golden spot']
  ]
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: 680, padding: 34, flexDirection: 'column', pointerFilter: 'block' }}
        uiBackground={PANEL_BG}
      >
        <Text value="<b>Welcome to DCL Dresser</b>" size={30} height={54} center />
        {lines.map(([title, text], index) => (
          <UiEntity key={title} uiTransform={{ width: '100%', height: 74, margin: { top: 10 }, padding: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 16 }}
            uiBackground={{ color: COLORS.surface }}>
            <UiEntity uiTransform={{ width: 46, height: 46, margin: { right: 16 }, flexShrink: 0, borderRadius: 23 }}
              uiBackground={{ color: COLORS.accent }}
              uiText={{ value: `<b>${index + 1}</b>`, fontSize: 20, color: COLORS.text, textAlign: 'middle-center' }} />
            <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
              <Text value={`<b>${title}</b>`} size={18} height={26} />
              <Text value={text} size={14} muted height={22} />
            </UiEntity>
          </UiEntity>
        ))}
        <UiEntity uiTransform={{ margin: { top: 22 }, width: '100%', justifyContent: 'center' }}>
          <Btn id="tips-ok" label="Let's go" width={220} height={54} fontSize={19} active onClick={() => (tipsSeen = true)} />
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}

/** Keeps the player in place while they edit, so the camera stays on them. Emotes still work. */
function lockMovement(locked: boolean): void {
  if (!locked) {
    InputModifier.deleteFrom(engine.PlayerEntity)
    return
  }
  InputModifier.createOrReplace(engine.PlayerEntity, {
    mode: InputModifier.Mode.Standard({
      disableWalk: true,
      disableJog: true,
      disableRun: true,
      disableJump: true,
      disableDoubleJump: true,
      disableGliding: true
    })
  })
}

function setOpen(value: boolean): void {
  open = value
  lockMovement(value)
  setMirror(value)
}

/** Opens the Avatar Creator on everything one creator has published */
export function browseCreator(address: string): void {
  if (!open) setOpen(true)
  setPhotoMode(false)
  contest.close()
  shopVisited = true
  showTab('shop')
  openCreator(address)
}

/** Opens the Avatar Creator on one item: its category, searched by name, with the item selected */
export function browseItem(worn: Worn): void {
  if (!open) setOpen(true)
  setPhotoMode(false)
  contest.close()
  const group = CATEGORY_GROUPS.findIndex((g) => g.kind === 'wearable' && g.categories.some(([value]) => value === worn.category))
  if (group >= 0) catalog.group = group
  nav.tab = 'catalog'
  filterCatalog({ category: group >= 0 ? worn.category! : catalog.category, search: worn.name, rarity: '', price: 0, onSaleOnly: false })
  select(null)
  executeTask(async () => {
    try {
      // by its link or URN, which finds this exact item even when others share its name
      const found = await fetchCatalog({ search: worn.marketPath ?? worn.urn, page: 0, pageSize: 1, sort: 'newest' })
      if (found.items[0]) select(found.items[0])
    } catch (error) {
      console.error('[ui] could not load the item', error)
    }
  })
}

function openShop(): void {
  showTab('shop')
  if (!shopVisited && shop.page.type === 'collections') openSection('collections')
  shopVisited = true
}

function Browser() {
  const View = VIEWS[nav.tab]
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: BROWSER.top, bottom: BROWSER.bottom, left: BROWSER.left, right: BROWSER.right },
        padding: 18,
        flexDirection: 'column',
        borderRadius: 20,
        pointerFilter: 'block'
      }}
      uiBackground={PANEL_BG}
    >
      <Row height={56}>
        <SearchBox />
        <UiEntity uiTransform={{ margin: { left: 10 } }}>
          <Btn id="close" label="X" width={48} height={48} fontSize={22} onClick={() => setOpen(false)} />
        </UiEntity>
      </Row>
      <Row height={52}>
        <Tab id="tab-home" label="Home" size={18} active={nav.tab === 'home'} onClick={() => showTab('home')} />
        {CATEGORY_GROUPS.map((group, index) => (
          <Tab key={group.label} id={`group-${group.label}`} label={group.label} size={18}
            active={nav.tab === 'catalog' && catalog.group === index}
            onClick={() => showCatalog(index)} />
        ))}
        {OTHER_TABS.map(([id, label]) => (
          <Tab key={id} id={`tab-${id}`} label={label} size={18} active={nav.tab === id}
            onClick={() => (id === 'shop' ? openShop() : showTab(id))} />
        ))}
      </Row>
      <View />
      {nav.tab === 'home' || nav.tab === 'catalog' || nav.tab === 'shop' ? <DetailsBar /> : null}
    </UiEntity>
  )
}

function Root() {
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
      {open && !inPhotoMode() ? <AvatarColumn /> : null}
      {open && !inPhotoMode() ? <Browser /> : null}
      {!tipsSeen && !inPhotoMode() ? <Tips /> : null}
      {inPhotoMode() ? (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 20, right: 20 } }}>
          <Btn id="exit-photo" label="Exit photo mode" width={220} height={52} onClick={() => setPhotoMode(false)} />
        </UiEntity>
      ) : null}
      {!open && !inPhotoMode() ? <Hud onOpen={() => setOpen(true)} /> : null}
      {!open && !inPhotoMode() && tipsSeen ? <VoteUi onDressUp={() => setOpen(true)} /> : null}
      <ShareDialog />
    </UiEntity>
  )
}

export function setupUi(): void {
  ReactEcsRenderer.setUiRenderer(Root, { virtualWidth: 1920, virtualHeight: 1080 })
  // Trending picks for the Today's pick card, before the editor is ever opened
  requestHome()

}
