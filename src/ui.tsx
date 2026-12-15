import ReactEcs, { ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { engine, InputModifier } from '@dcl/sdk/ecs'
import { catalog, CATEGORY_GROUPS } from './catalog'
import { setMirror } from './mirrorCamera'
import { nav, showCatalog, showTab, TabId } from './nav'
import { inPhotoMode, setPhotoMode } from './share'
import { openSection, requestHome, shop } from './shop'
import { AvatarColumn } from './ui/AvatarColumn'
import { BodyTab } from './ui/BodyTab'
import { CatalogTab } from './ui/CatalogTab'
import { Hud } from './ui/Hud'
import { DetailsBar } from './ui/DetailsBar'
import { HomeTab } from './ui/HomeTab'
import { PlayersTab } from './ui/PlayersTab'
import { SavedTab } from './ui/SavedTab'
import { SearchBox } from './ui/SearchBox'
import { ShopTab } from './ui/ShopTab'
import { BROWSER, Btn, COLORS, hoverEvents, isHovered, Row, Tab, Text } from './ui/theme'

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
  const lines = [
    'Press Open Avatar Creator at the top to start dressing up',
    'Click an item to try it on, click it again to take it off',
    'Home has trending picks, Shop finds collections and creators',
    'Search any player by wallet address, even offline, and copy their look',
    'Emotes you play (or pin) stay on a bar at the top, even with this closed',
    'Photo mode hides this screen so you can take a picture with the Explorer camera'
  ]
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: 760, padding: 24, flexDirection: 'column', borderRadius: 20, pointerFilter: 'block' }}
        uiBackground={{ color: COLORS.panel }}
      >
        <UiEntity uiTransform={{ width: '100%', height: 50 }}>
          <Text value="<b>Welcome to DCL Dresser</b>" size={28} height={50} />
        </UiEntity>
        {lines.map((line) => (
          <UiEntity key={line} uiTransform={{ width: '100%', height: 36 }}>
            <Text value={`- ${line}`} size={18} muted height={36} />
          </UiEntity>
        ))}
        <UiEntity uiTransform={{ margin: { top: 12 }, width: '100%', justifyContent: 'center' }}>
          <Btn id="tips-ok" label="Got it" width={200} height={52} active onClick={() => (tipsSeen = true)} />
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
      uiBackground={{ color: COLORS.panel }}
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
    </UiEntity>
  )
}

export function setupUi(): void {
  ReactEcsRenderer.setUiRenderer(Root, { virtualWidth: 1920, virtualHeight: 1080 })
  // Trending picks for the Today's pick card, before the editor is ever opened
  requestHome()

}
