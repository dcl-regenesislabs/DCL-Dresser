import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { executeTask } from '@dcl/sdk/ecs'
import { triggerEmote } from '~system/RestrictedActions'
import { Btn, Text } from './theme'

const EMOTES: Array<[string, string]> = [
  ['wave', 'Wave'], ['clap', 'Clap'], ['dance', 'Dance'], ['disco', 'Disco'],
  ['robot', 'Robot'], ['tik', 'Tik'], ['tektonik', 'Tektonik'], ['hammer', 'Hammer'],
  ['fistpump', 'Fist pump'], ['raiseHand', 'Raise hand'], ['handsair', 'Hands up'], ['kiss', 'Kiss'],
  ['money', 'Money'], ['shrug', 'Shrug'], ['dab', 'Dab'], ['headexplode', 'Mind blown']
]

export function EmotesTab() {
  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexDirection: 'column' }}>
      <Text value="Pose your avatar" muted height={44} />
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap' }}>
        {EMOTES.map(([id, label]) => (
          <Btn key={id} id={`emote-${id}`} label={label} width={160} height={90} fontSize={18}
            onClick={() => {
              executeTask(async () => {
                await triggerEmote({ predefinedEmote: id })
              })
            }} />
        ))}
      </UiEntity>
    </UiEntity>
  )
}
