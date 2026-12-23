// Left side of the editor: the live avatar inside a frame, with worn items underneath.
// The frame is see-through. The camera puts the player's real avatar behind it.
import { ShareButton } from './ShareButton'
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { itemUrn, thumbnailUrl } from '../marketplaceApi'
import { isCloseUp, rotateMirror, toggleCloseUp } from '../mirrorCamera'
import { canRedo, canUndo, getLook, isComparing, isModified, redo, removeItem, resetToProfile, saveCurrentLook, toggleCompare, undo } from '../outfit'
import { randomLook, rolling } from '../random'
import { setPhotoMode, openShare } from '../share'
import { balance, refreshBalance } from '../balance'
import { BuyList, PriceBar } from './OutfitPrice'
import { Coin, amount } from './Price'
import { Btn, COLORS, FRAME, hoverEvents, isHovered } from './theme'

function WornStrip() {
  const items = getLook()?.items ?? []
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: FRAME.left, bottom: FRAME.bottom - 116 },
        width: FRAME.width,
        height: 106,
        padding: 8,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignContent: 'flex-start',
        overflow: 'scroll',
        borderRadius: 16,
        pointerFilter: 'block'
      }}
      uiBackground={{ color: COLORS.panel }}
    >
      {items.map((item) => {
        const id = `worn-${item.urn}`
        return (
          <UiEntity
            key={item.urn}
            uiTransform={{ width: 62, height: 62, margin: 3, flexShrink: 0, borderRadius: 10 }}
            uiBackground={{ color: isHovered(id) ? COLORS.hover : COLORS.surface }}
            onMouseDown={() => removeItem(item.urn)}
            {...hoverEvents(id)}
          >
            <UiEntity
              uiTransform={{ width: '100%', height: '100%' }}
              uiBackground={{ textureMode: 'stretch', texture: { src: thumbnailUrl(itemUrn(item.urn)) } }}
              uiText={{ value: isHovered(id) ? '<b>X</b>' : '', fontSize: 28, color: COLORS.text, textAlign: 'middle-center' }}
            />
          </UiEntity>
        )
      })}
    </UiEntity>
  )
}

const RAIL = { width: 104, gap: 10 }

function Tool(props: { id: string; label: string; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return <Btn {...props} width={RAIL.width - 16} height={38} fontSize={14} />
}

function Divider() {
  return <UiEntity uiTransform={{ width: RAIL.width - 40, height: 2, margin: { top: 6, bottom: 6 }, flexShrink: 0 }} uiBackground={{ color: COLORS.line }} />
}

/** Every avatar control, beside the frame so nothing covers the avatar */
function ToolRail() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: FRAME.left - RAIL.width - RAIL.gap, top: FRAME.top },
        width: RAIL.width,
        padding: { top: 6, bottom: 6, left: 5, right: 5 },
        flexDirection: 'column',
        alignItems: 'center',
        borderRadius: 16,
        pointerFilter: 'block'
      }}
      uiBackground={{ color: COLORS.panel }}
    >
      <Tool id="rotate-left" label="< Turn" onClick={() => rotateMirror(-45)} />
      <Tool id="rotate-right" label="Turn >" onClick={() => rotateMirror(45)} />
      <Tool id="close-up" label={isCloseUp() ? 'Body' : 'Face'} active={isCloseUp()} onClick={toggleCloseUp} />
      <Divider />
      <Tool id="undo" label="Undo" disabled={!canUndo()} onClick={undo} />
      <Tool id="redo" label="Redo" disabled={!canRedo()} onClick={redo} />
      <Tool id="compare" label={isComparing() ? 'After' : 'Before'} active={isComparing()} disabled={!isModified()} onClick={toggleCompare} />
      <Tool id="random" label={rolling ? '...' : 'Random'} onClick={randomLook} />
      <Tool id="reset" label="Reset" disabled={!isModified()} onClick={resetToProfile} />
      <Divider />
      <Tool id="photo" label="Photo" onClick={() => setPhotoMode(true)} />
      <Tool id="share" label="3D links" onClick={openShare} />
    </UiEntity>
  )
}

/** What the player has to spend */
function Wallet() {
  refreshBalance()
  if (balance.mana === null) return null
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: FRAME.left, top: FRAME.top - 54 },
        width: FRAME.width,
        height: 44,
        padding: { left: 14, right: 6 },
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        pointerFilter: 'block'
      }}
      uiBackground={{ color: COLORS.panel }}
    >
      <UiEntity
        uiTransform={{ height: 30, margin: { right: 12 } }}
        uiText={{ value: 'You have', fontSize: 14, color: COLORS.muted, textAlign: 'middle-left' }}
      />
      <Coin icon="mana" value={`${amount(balance.mana)} MANA`} size={16} />
    </UiEntity>
  )
}

export function AvatarColumn() {
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }}>
      <UiEntity
        uiTransform={{
          positionType: 'absolute',
          position: { left: FRAME.left, top: FRAME.top, bottom: FRAME.bottom },
          width: FRAME.width,
          padding: 12,
          flexDirection: 'column',
          justifyContent: 'flex-end',
          borderRadius: 20,
          borderWidth: 4,
          borderColor: COLORS.line
        }}
      >
        <UiEntity uiTransform={{ width: '100%', height: 48, flexDirection: 'row', justifyContent: 'center' }}>
          <Btn id="quick-save" label="Save outfit" width={160} height={46} active onClick={saveCurrentLook} />
          <ShareButton id="post-x" width={164} />
        </UiEntity>
      </UiEntity>
      <ToolRail />
      <Wallet />
      <WornStrip />
      <PriceBar />
      <BuyList />
    </UiEntity>
  )
}
