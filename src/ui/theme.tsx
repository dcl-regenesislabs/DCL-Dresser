// Colors and the small building blocks every screen uses
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'

// Layout in virtual pixels (the UI is designed for 1920x1080).
/** The avatar column. It starts right of Decentraland's own minimap and chat. */
export const FRAME = { left: 450, width: 400, top: 90, bottom: 200 }
/** The item browser. The right margin leaves room for the preview's tools menu. */
export const BROWSER = { left: 870, right: 140, top: 16, bottom: 16 }

// Modeled on the in-game Marketplace: violet panels, red actions, rarity colored cards
export const COLORS = {
  panel: Color4.create(0.29, 0.04, 0.54, 0.96),
  surface: Color4.create(0.22, 0.04, 0.4, 0.88),
  hover: Color4.create(0.38, 0.13, 0.63, 0.96),
  accent: Color4.create(1, 0.18, 0.33, 1),
  accentHover: Color4.create(1, 0.34, 0.47, 1),
  line: Color4.create(0.85, 0.65, 1, 0.3),
  text: Color4.White(),
  muted: Color4.create(0.8, 0.72, 0.92, 1),
  clear: Color4.create(0, 0, 0, 0)
}

/** The violet gradient behind the big panels */
export const PANEL_BG = {
  textureMode: 'nine-slices' as const,
  texture: { src: 'assets/images/ui/panel.png' },
  textureSlices: { top: 0.2, bottom: 0.2, left: 0.2, right: 0.2 }
}

/** The official Decentraland rarity colors */
export const RARITY: Record<string, Color4> = {
  common: Color4.fromHexString('#ABC1C1'),
  uncommon: Color4.fromHexString('#ED6D4F'),
  rare: Color4.fromHexString('#36CF75'),
  epic: Color4.fromHexString('#438FFF'),
  legendary: Color4.fromHexString('#A14BF3'),
  exotic: Color4.fromHexString('#9BD141'),
  mythic: Color4.fromHexString('#FF4BED'),
  unique: Color4.fromHexString('#FEA217')
}

/** The glowing backdrop behind an item's picture */
export function rarityBg(rarity: string) {
  const name = RARITY[rarity] ? rarity : 'common'
  return { textureMode: 'stretch' as const, texture: { src: `assets/images/ui/rarity-${name}.png` } }
}

/** Behind a card's picture. The rounded corners and border are part of the image: a border radius on a square image leaves its corners showing. */
export function rarityCardBg(rarity: string) {
  const name = RARITY[rarity] ? rarity : 'common'
  return {
    textureMode: 'nine-slices' as const,
    texture: { src: `assets/images/ui/card-${name}.png` },
    textureSlices: { top: 0.2, bottom: 0.2, left: 0.2, right: 0.2 }
  }
}

/** The small tinted pill with the rarity's name */
export function RarityBadge(props: { rarity: string }) {
  const color = RARITY[props.rarity] ?? RARITY.common
  const label = (props.rarity || 'common').toUpperCase()
  return (
    <UiEntity
      uiTransform={{ width: label.length * 8 + 18, height: 22, flexShrink: 0, borderRadius: 6 }}
      uiBackground={{ color: Color4.create(color.r, color.g, color.b, 0.22) }}
      uiText={{ value: `<b>${label}</b>`, fontSize: 11, color: Color4.lerp(color, Color4.White(), 0.25), textAlign: 'middle-center' }}
    />
  )
}

/** Id of the element under the pointer */
let hovered = ''

export function isHovered(id: string): boolean {
  return hovered === id
}

export function hoverEvents(id: string) {
  return {
    onMouseEnter: () => {
      hovered = id
    },
    onMouseLeave: () => {
      if (hovered === id) hovered = ''
    }
  }
}

interface ButtonProps {
  key?: string
  id: string
  label: string
  onClick: () => void
  width?: number | `${number}%`
  height?: number
  fontSize?: number
  active?: boolean
  disabled?: boolean
}

export function Btn(props: ButtonProps) {
  const hover = isHovered(props.id) && !props.disabled
  const color = props.active
    ? hover
      ? COLORS.accentHover
      : COLORS.accent
    : hover
    ? COLORS.hover
    : COLORS.surface
  return (
    <UiEntity
      key={props.key}
      uiTransform={{
        width: props.width ?? 120,
        height: props.height ?? 40,
        margin: 3,
        borderRadius: 10,
        flexShrink: 0,
        opacity: props.disabled ? 0.4 : 1
      }}
      uiBackground={{ color }}
      uiText={{ value: props.label, fontSize: props.fontSize ?? 16, color: COLORS.text, textAlign: 'middle-center' }}
      onMouseDown={() => {
        if (!props.disabled) props.onClick()
      }}
      {...hoverEvents(props.id)}
    />
  )
}

export function Row(props: { children?: ReactEcs.JSX.ReactNode; height?: number }) {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: props.height ?? 46,
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 0
      }}
    >
      {props.children}
    </UiEntity>
  )
}

export function Text(props: { value: string; size?: number; muted?: boolean; height?: number; center?: boolean }) {
  return (
    <UiEntity
      uiTransform={{ width: '100%', height: props.height ?? 30, flexShrink: 0 }}
      uiText={{
        value: props.value,
        fontSize: props.size ?? 16,
        color: props.muted ? COLORS.muted : COLORS.text,
        textAlign: props.center ? 'middle-center' : 'middle-left'
      }}
    />
  )
}

/** A text tab with a line under the selected one */
export function Tab(props: { key?: string; id: string; label: string; active: boolean; onClick: () => void; size?: number }) {
  const size = props.size ?? 20
  const lit = props.active || isHovered(props.id)
  return (
    <UiEntity
      key={props.key}
      uiTransform={{
        height: size + 20,
        width: props.label.length * size * 0.6 + 24,
        margin: { right: 4 },
        flexShrink: 0,
        borderWidth: { top: 0, left: 0, right: 0, bottom: 3 },
        borderColor: props.active ? COLORS.accent : COLORS.clear
      }}
      uiText={{ value: props.label, fontSize: size, color: lit ? COLORS.text : COLORS.muted, textAlign: 'middle-center' }}
      onMouseDown={props.onClick}
      {...hoverEvents(props.id)}
    />
  )
}
