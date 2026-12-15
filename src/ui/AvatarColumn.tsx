// Left side of the editor: the live avatar inside a frame, with worn items underneath.
// The frame is see-through. The camera puts the player's real avatar behind it.
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { itemUrn, thumbnailUrl } from '../marketplaceApi'
import { isCloseUp, rotateMirror, toggleCloseUp } from '../mirrorCamera'
import { canRedo, canUndo, getLook, isComparing, isModified, redo, removeItem, resetToProfile, saveCurrentLook, toggleCompare, undo } from '../outfit'
import { randomLook, rolling } from '../random'
import { setPhotoMode, shareOnX } from '../share'
import { BuyList, PriceBar } from './OutfitPrice'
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
          justifyContent: 'space-between',
          borderRadius: 20,
          borderWidth: 4,
          borderColor: COLORS.panel
        }}
      >
        {/* Everything sits on the top and bottom edges, so the avatar in the middle stays clear */}
        <UiEntity uiTransform={{ width: '100%', height: 104, flexDirection: 'column', justifyContent: 'space-between' }}>
          <UiEntity uiTransform={{ width: '100%', height: 48, flexDirection: 'row', justifyContent: 'space-between' }}>
            <Btn id="reset" label="Reset" width={96} disabled={!isModified()} onClick={resetToProfile} />
            <Btn id="photo" label="Photo mode" width={150} onClick={() => setPhotoMode(true)} />
            <Btn id="close-up" label={isCloseUp() ? 'Body' : 'Face'} width={96} active={isCloseUp()} onClick={toggleCloseUp} />
          </UiEntity>
          <UiEntity uiTransform={{ width: '100%', height: 48, flexDirection: 'row', justifyContent: 'space-between' }}>
            <Btn id="rotate-left" label="< Turn" width={96} onClick={() => rotateMirror(-45)} />
            <Btn id="share-x" label="Share on X" width={150} onClick={shareOnX} />
            <Btn id="rotate-right" label="Turn >" width={96} onClick={() => rotateMirror(45)} />
          </UiEntity>
        </UiEntity>
        <UiEntity uiTransform={{ width: '100%', height: 48, flexDirection: 'row', justifyContent: 'center' }}>
          <Btn id="quick-save" label="Save outfit" width={200} active onClick={saveCurrentLook} />
        </UiEntity>
      </UiEntity>
      {/* Small tools on the frame's right edge, clear of the avatar */}
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { left: FRAME.left + FRAME.width - 92, top: FRAME.top + 130 }, width: 84, flexDirection: 'column' }}
      >
        <Btn id="undo" label="Undo" width={84} height={42} fontSize={15} disabled={!canUndo()} onClick={undo} />
        <UiEntity uiTransform={{ height: 6 }} />
        <Btn id="redo" label="Redo" width={84} height={42} fontSize={15} disabled={!canRedo()} onClick={redo} />
        <UiEntity uiTransform={{ height: 6 }} />
        <Btn id="random" label={rolling ? '...' : 'Random'} width={84} height={42} fontSize={15} onClick={randomLook} />
        <UiEntity uiTransform={{ height: 6 }} />
        <Btn id="compare" label={isComparing() ? 'After' : 'Before'} width={84} height={42} fontSize={15}
          active={isComparing()} disabled={!isModified()} onClick={toggleCompare} />
      </UiEntity>
      {/* Small tools on the frame's right edge, clear of the avatar */}
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { left: FRAME.left + FRAME.width - 92, top: FRAME.top + 130 }, width: 84, flexDirection: 'column' }}
      >
        <Btn id="undo" label="Undo" width={84} height={42} fontSize={15} disabled={!canUndo()} onClick={undo} />
        <UiEntity uiTransform={{ height: 6 }} />
        <Btn id="redo" label="Redo" width={84} height={42} fontSize={15} disabled={!canRedo()} onClick={redo} />
        <UiEntity uiTransform={{ height: 6 }} />
        <Btn id="random" label={rolling ? '...' : 'Random'} width={84} height={42} fontSize={15} onClick={randomLook} />
        <UiEntity uiTransform={{ height: 6 }} />
        <Btn id="compare" label={isComparing() ? 'After' : 'Before'} width={84} height={42} fontSize={15}
          active={isComparing()} disabled={!isModified()} onClick={toggleCompare} />
      </UiEntity>
      <WornStrip />
      <PriceBar />
      <BuyList />
      <PriceBar />
      <BuyList />
    </UiEntity>
  )
}
