import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { postOnX, preparing } from '../share'
import { COLORS, hoverEvents, isHovered } from './theme'

export function ShareButton(props: { id: string; width: number; disabled?: boolean; onClick?: () => void }) {
  const disabled = preparing || props.disabled
  return (
    <UiEntity
      uiTransform={{
        width: props.width, height: 46, margin: 3, flexShrink: 0, borderRadius: 10,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.6 : 1
      }}
      uiBackground={{ color: Color4.fromHexString(isHovered(props.id) && !disabled ? '#332A43' : '#100D18') }}
      onMouseDown={() => { if (!disabled) (props.onClick ?? postOnX)() }}
      {...hoverEvents(props.id)}
    >
      <UiEntity uiTransform={{ width: 18, height: 18, margin: { right: 9 }, pointerFilter: 'none' }}
        uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/ui/x.png' } }} />
      <UiEntity uiTransform={{ width: 90, height: 30, pointerFilter: 'none' }}
        uiText={{ value: preparing ? 'Opening...' : '<b>Share on X</b>', fontSize: 16, color: COLORS.text, textAlign: 'middle-center' }} />
    </UiEntity>
  )
}
