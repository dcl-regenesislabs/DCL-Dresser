import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { BODY_FEMALE, BODY_MALE, getLook, setBodyShape, setColor } from '../outfit'
import { RGB } from '../types'
import { Btn, COLORS, hoverEvents, Row, Text } from './theme'

const rgb = (r: number, g: number, b: number): RGB => ({ r: r / 255, g: g / 255, b: b / 255 })

const SKIN = [
  rgb(255, 228, 198), rgb(255, 221, 188), rgb(242, 194, 165), rgb(221, 177, 143), rgb(204, 155, 119),
  rgb(154, 118, 92), rgb(125, 93, 71), rgb(112, 76, 56), rgb(82, 54, 40), rgb(56, 34, 24),
  rgb(120, 190, 110), rgb(110, 150, 230), rgb(190, 130, 220), rgb(220, 80, 80)
]
const HAIR = [
  rgb(20, 18, 18), rgb(72, 36, 0), rgb(121, 70, 30), rgb(172, 116, 62), rgb(233, 193, 117),
  rgb(250, 230, 180), rgb(235, 235, 235), rgb(190, 60, 30), rgb(255, 80, 160), rgb(150, 70, 210),
  rgb(50, 100, 230), rgb(40, 190, 200), rgb(60, 180, 80), rgb(250, 200, 20)
]
const EYES = [
  rgb(56, 34, 18), rgb(95, 57, 26), rgb(140, 96, 40), rgb(80, 120, 60), rgb(60, 170, 120),
  rgb(50, 110, 200), rgb(130, 180, 230), rgb(120, 120, 130), rgb(150, 70, 210), rgb(220, 40, 40)
]

function same(a: RGB, b: RGB): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.02
}

function Swatches(props: { title: string; part: 'skinColor' | 'hairColor' | 'eyeColor'; colors: RGB[] }) {
  const selected = getLook()?.[props.part]
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', margin: { top: 18 } }}>
      <Text value={props.title} size={18} />
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap' }}>
        {props.colors.map((c, index) => (
          <UiEntity
            key={`${props.part}-${index}`}
            uiTransform={{
              width: 60,
              height: 60,
              margin: 5,
              borderRadius: 30,
              borderWidth: 4,
              borderColor: selected && same(selected, c) ? COLORS.text : COLORS.clear
            }}
            uiBackground={{ color: Color4.create(c.r, c.g, c.b, 1) }}
            onMouseDown={() => setColor(props.part, c)}
            {...hoverEvents(`${props.part}-${index}`)}
          />
        ))}
      </UiEntity>
    </UiEntity>
  )
}

export function BodyTab() {
  const shape = getLook()?.bodyShape
  return (
    <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexBasis: 0, flexDirection: 'column', overflow: 'scroll' }}>
      <Text value="Body shape" size={18} />
      <Row>
        <Btn id="body-a" label="Body A (male)" width={220} active={shape === BODY_MALE}
          onClick={() => setBodyShape(BODY_MALE)} />
        <Btn id="body-b" label="Body B (female)" width={220} active={shape === BODY_FEMALE}
          onClick={() => setBodyShape(BODY_FEMALE)} />
      </Row>
      <Swatches title="Skin" part="skinColor" colors={SKIN} />
      <Swatches title="Hair" part="hairColor" colors={HAIR} />
      <Swatches title="Eyes" part="eyeColor" colors={EYES} />
    </UiEntity>
  )
}
