import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { wearLook } from '../outfit'
import { lookup } from '../lookup'
import { getOtherPlayers, OtherPlayer } from '../sharedLooks'
import { LookThumbnails } from './SavedTab'
import { Btn, COLORS, Text } from './theme'

function PlayerCard(props: { key?: string; player: OtherPlayer; note: string }) {
  const player = props.player
  return (
    <UiEntity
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
          <Text value={props.note} size={12} muted height={18} />
        </UiEntity>
        <Btn id={`copy-${player.address}`} label="Copy look" width={120} active onClick={() => wearLook(player.look)} />
      </UiEntity>
      <UiEntity uiTransform={{ margin: { top: 8 } }}>
        <LookThumbnails look={player.look} />
      </UiEntity>
    </UiEntity>
  )
}

export function PlayersTab() {
  const players = getOtherPlayers()
  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}>
      {lookup.query ? (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0 }}>
          <Text value={`Players matching "${lookup.query}"`} size={18} height={36} />
          {lookup.results.map((player) => (
            <PlayerCard key={`found-${player.address}`} player={player} note="Public profile, online or not" />
          ))}
          {lookup.loading ? <Text value="Looking..." muted center height={60} /> : null}
          {lookup.error ? <Text value={lookup.error} muted center height={60} /> : null}
          {!lookup.loading && !lookup.error && lookup.results.length === 0 ? (
            <Text value="No profile found. Try a wallet address, a NAME or a creator's name." muted center height={80} />
          ) : null}
          <Text value="In this scene" size={18} height={36} />
        </UiEntity>
      ) : (
        <Text value="Search above for any player by wallet address, NAME or creator name, even if they are offline." size={14} muted height={40} />
      )}
      {players.length === 0 ? (
        <Text value="No one else is here yet. Invite a friend and copy their style." muted center height={100} />
      ) : null}
      {players.map((player) => (
        <PlayerCard key={player.address} player={player} note={player.styled ? 'Styled here' : 'Wearing their own outfit'} />
      ))}
    </UiEntity>
  )
}
