// Colors and the small building blocks every screen uses
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'

// Layout in virtual pixels (the UI is designed for 1920x1080).
/** The avatar column. It starts right of Decentraland's own minimap and chat. */
export const FRAME = { left: 450, width: 400, top: 90, bottom: 200 }
/** The item browser. The right margin leaves room for the preview's tools menu. */
export const BROWSER = { left: 870, right: 140, top: 16, bottom: 16 }

export const COLORS = {
  panel: Color4.create(0.13, 0.14, 0.15, 0.96),
  surface: Color4.create(0.21, 0.22, 0.24, 1),
  hover: Color4.create(0.29, 0.3, 0.33, 1),
  accent: Color4.create(0.15, 0.75, 0.4, 1),
  accentHover: Color4.create(0.2, 0.85, 0.48, 1),
  line: Color4.create(1, 1, 1, 0.25),
  text: Color4.White(),
  muted: Color4.create(0.66, 0.68, 0.72, 1),
  clear: Color4.create(0, 0, 0, 0)
}

export const RARITY: Record<string, Color4> = {
  common: Color4.create(0.45, 0.5, 0.52, 1),
  uncommon: Color4.create(0.82, 0.42, 0.22, 1),
  rare: Color4.create(0.2, 0.6, 0.35, 1),
  epic: Color4.create(0.27, 0.45, 0.85, 1),
  legendary: Color4.create(0.52, 0.25, 0.75, 1),
  exotic: Color4.create(0.6, 0.7, 0.15, 1),
  mythic: Color4.create(0.8, 0.2, 0.65, 1),
  unique: Color4.create(0.8, 0.6, 0.1, 1)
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
        borderColor: props.active ? COLORS.text : COLORS.clear
      }}
      uiText={{ value: props.label, fontSize: size, color: lit ? COLORS.text : COLORS.muted, textAlign: 'middle-center' }}
      onMouseDown={props.onClick}
      {...hoverEvents(props.id)}
    />
  )
}
