import ReactEcs, { Input, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { closeShare, importLook, photoPage, share, shareAction } from '../share'
import { Btn, COLORS, PANEL_BG, Row, Text } from './theme'

export function ShareDialog() {
  const dialog = share
  if (!dialog) return null
  const action = { width: 174, height: 48, disabled: !dialog.link }
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%',
        justifyContent: 'center', alignItems: 'center', pointerFilter: 'block'
      }}
      uiBackground={{ color: Color4.create(0, 0, 0, 0.55) }}
    >
      <UiEntity uiTransform={{ width: 600, padding: 30, flexDirection: 'column' }} uiBackground={PANEL_BG}>
        <Row height={50}>
          <UiEntity uiTransform={{ flexGrow: 1 }}>
            <Text value="<b>Share your outfit</b>" size={26} height={44} />
          </UiEntity>
          <Btn id="share-close" label="X" width={42} height={42} onClick={closeShare} />
        </Row>
        <Text value="Anyone with the link can view your look in 3D." size={16} muted height={40} />
        <Row height={60}>
          <Btn id="share-copy" label="Copy outfit link" {...action} active onClick={() => shareAction('copy')} />
          <Btn id="share-preview" label="Preview in 3D" {...action} onClick={() => shareAction('preview')} />
          <Btn id="share-x" label="Share on X" {...action} disabled={!dialog.link || !photoPage} onClick={() => shareAction('x')} />
        </Row>
        <UiEntity uiTransform={{ height: 2, margin: { top: 16, bottom: 12 } }} uiBackground={{ color: COLORS.line }} />
        <Text value="<b>Try a shared outfit</b>" size={19} height={38} />
        <Row height={56}>
          <Input
            uiTransform={{ width: 406, height: 46, borderRadius: 10 }}
            uiBackground={{ color: COLORS.surface }}
            placeholder="Paste the copied outfit link"
            placeholderColor={COLORS.muted}
            color={COLORS.text}
            fontSize={16}
            onChange={(value) => (dialog.input = value)}
            onSubmit={importLook}
          />
          <Btn id="share-import" label="Try on" width={128} height={46} onClick={() => importLook(dialog.input)} />
        </Row>
        <Text value={dialog.message || 'Use Undo to return to your previous outfit.'} muted={!dialog.message} center size={15} height={36} />
      </UiEntity>
    </UiEntity>
  )
}
