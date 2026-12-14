import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { wearLook } from '../outfit'
import { getOtherPlayers } from '../sharedLooks'
import { LookThumbnails } from './SavedTab'
import { Btn, COLORS, Text } from './theme'

export function PlayersTab() {
  const players = getOtherPlayers()
  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}>
      {players.length === 0 ? (
        <Text value="No one else is here yet. Invite a friend and copy their style." muted center height={100} />
      ) : null}
      {players.map((player) => (
        <UiEntity
          key={player.address}
          uiTransform={{ width: '100%', height: 138, margin: { bottom: 8 }, padding: 12, flexDirection: 'column', borderRadius: 12, flexShrink: 0 }}
          uiBackground={{ color: COLORS.surface }}
        >
          <UiEntity uiTransform={{ width: '100%', height: 46, flexDirection: 'row', alignItems: 'center' }}>
            <UiEntity
              uiTransform={{ width: 42, height: 42, margin: { right: 10 }, borderRadius: 21 }}
              uiBackground={{ textureMode: 'stretch', avatarTexture: { userId: player.address } }}
            />
            <UiEntity uiTransform={{ width: 480, flexDirection: 'column' }}>
              <Text value={player.name} height={24} />
              <Text value={player.styled ? 'Styled here' : 'Wearing their own outfit'} size={12} muted height={18} />
            </UiEntity>
            <Btn id={`copy-${player.address}`} label="Copy look" width={120} active
              onClick={() => wearLook(player.look)} />
          </UiEntity>
          <UiEntity uiTransform={{ margin: { top: 8 } }}>
            <LookThumbnails look={player.look} />
          </UiEntity>
        </UiEntity>
      ))}
    </UiEntity>
  )
}
