import ReactEcs, { ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { engine, InputModifier } from '@dcl/sdk/ecs'
import { catalog, CATEGORY_GROUPS, selectGroup } from './catalog'
import { setMirror } from './mirrorCamera'
import { AvatarColumn } from './ui/AvatarColumn'
import { BodyTab } from './ui/BodyTab'
import { CatalogTab, SearchBox } from './ui/CatalogTab'
import { EmotesTab } from './ui/EmotesTab'
import { PlayersTab } from './ui/PlayersTab'
import { SavedTab } from './ui/SavedTab'
import { BROWSER, Btn, COLORS, Row, Tab } from './ui/theme'

/** Tabs after the catalog's own category groups */
const EXTRA_TABS = [
  { label: 'Body', view: BodyTab },
  { label: 'Emotes', view: EmotesTab },
  { label: 'Outfits', view: SavedTab },
  { label: 'Players', view: PlayersTab }
]

let open = false
/** Index into EXTRA_TABS, or -1 while browsing the catalog */
let extra = -1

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

function Browser() {
  const View = extra === -1 ? CatalogTab : EXTRA_TABS[extra].view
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
        {CATEGORY_GROUPS.map((group, index) => (
          <Tab key={group.label} id={`group-${group.label}`} label={group.label}
            active={extra === -1 && catalog.group === index}
            onClick={() => {
              extra = -1
              selectGroup(index)
            }} />
        ))}
        {EXTRA_TABS.map((tab, index) => (
          <Tab key={tab.label} id={`tab-${tab.label}`} label={tab.label} active={extra === index}
            onClick={() => {
              extra = index
            }} />
        ))}
      </Row>
      <View />
    </UiEntity>
  )
}

function Root() {
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
      {open ? <AvatarColumn /> : null}
      {open ? <Browser /> : null}
      {!open ? (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: 40 }, width: '100%', justifyContent: 'center' }}>
          <Btn id="open" label="Open Avatar Creator" width={300} height={64} fontSize={22} active
            onClick={() => setOpen(true)} />
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}

export function setupUi(): void {
  ReactEcsRenderer.setUiRenderer(Root, { virtualWidth: 1920, virtualHeight: 1080 })

}
