// Left side of the editor: the live avatar inside a frame, with worn items underneath.
// The frame is see-through. The camera puts the player's real avatar behind it.
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { itemUrn, thumbnailUrl } from '../marketplaceApi'
import { isCloseUp, rotateMirror, toggleCloseUp } from '../mirrorCamera'
import { getLook, isModified, removeItem, resetToProfile, saveCurrentLook } from '../outfit'
import { Btn, COLORS, FRAME, hoverEvents, isHovered } from './theme'

function WornStrip() {
  const items = getLook()?.items ?? []
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: FRAME.left, bottom: FRAME.bottom - 168 },
        width: FRAME.width,
        height: 154,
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
        <UiEntity uiTransform={{ width: '100%', height: 48, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Btn id="reset" label="Reset" width={96} disabled={!isModified()} onClick={resetToProfile} />
          <Btn id="close-up" label={isCloseUp() ? 'Body' : 'Face'} width={96} active={isCloseUp()} onClick={toggleCloseUp} />
        </UiEntity>
        <UiEntity uiTransform={{ width: '100%', height: 48, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Btn id="rotate-left" label="< Turn" width={96} onClick={() => rotateMirror(-45)} />
          <Btn id="quick-save" label="Save outfit" width={140} active onClick={saveCurrentLook} />
          <Btn id="rotate-right" label="Turn >" width={96} onClick={() => rotateMirror(45)} />
        </UiEntity>
      </UiEntity>
      <WornStrip />
    </UiEntity>
  )
}
