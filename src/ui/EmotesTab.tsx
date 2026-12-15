import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { playEmote, playingEmote } from '../emotes'
import { Btn } from './theme'

const EMOTES: Array<[string, string]> = [
  ['wave', 'Wave'], ['clap', 'Clap'], ['dance', 'Dance'], ['disco', 'Disco'],
  ['robot', 'Robot'], ['tik', 'Tik'], ['tektonik', 'Tektonik'], ['hammer', 'Hammer'],
  ['fistpump', 'Fist pump'], ['raiseHand', 'Raise hand'], ['handsair', 'Hands up'], ['kiss', 'Kiss'],
  ['money', 'Money'], ['shrug', 'Shrug'], ['dab', 'Dab'], ['headexplode', 'Mind blown']
]

/** The emotes every avatar has */
export function BasicEmotes() {
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap' }}>
      {EMOTES.map(([id, label]) => (
        <Btn key={id} id={`emote-${id}`} label={label} width={160} height={90} fontSize={18}
          active={playingEmote() === id} onClick={() => playEmote(id, { name: label })} />
      ))}
    </UiEntity>
  )
}
