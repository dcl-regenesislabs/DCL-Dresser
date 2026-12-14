import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { itemUrn, thumbnailUrl } from '../marketplaceApi'
import { deleteSavedLook, getSavedLooks, saveCurrentLook, wearLook } from '../outfit'
import { Look } from '../types'
import { Btn, COLORS, Text } from './theme'

export function LookThumbnails(props: { look: Look }) {
  return (
    <UiEntity uiTransform={{ width: 420, height: 62, flexDirection: 'row' }}>
      {props.look.items.slice(-6).map((item) => (
        <UiEntity
          key={item.urn}
          uiTransform={{ width: 62, height: 62, margin: { right: 6 } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: thumbnailUrl(itemUrn(item.urn)) } }}
        />
      ))}
    </UiEntity>
  )
}

export function SavedTab() {
  const looks = getSavedLooks()
  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}>
      <Btn id="save-look" label="Save current look" width={678} height={48} active onClick={saveCurrentLook} />
      <Text value="Up to 6 looks, kept until you leave Decentraland." size={13} muted center />
      {looks.map((look, index) => (
        <UiEntity
          key={`saved-${index}`}
          uiTransform={{ width: '100%', height: 86, flexShrink: 0, margin: { top: 8 }, padding: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 12 }}
          uiBackground={{ color: COLORS.surface }}
        >
          <LookThumbnails look={look} />
          <UiEntity uiTransform={{ width: 230, flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Btn id={`wear-${index}`} label="Wear" width={100} active onClick={() => wearLook(look)} />
            <Btn id={`delete-${index}`} label="Delete" width={90} onClick={() => deleteSavedLook(index)} />
          </UiEntity>
        </UiEntity>
      ))}
    </UiEntity>
  )
}
