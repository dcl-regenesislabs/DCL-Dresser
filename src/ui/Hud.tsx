// What shows while the editor is closed: the open button, quick tools, outfit slots,
// the emote bar and a trending pick to try on
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { barEmotes, isPinned, playEmote, playingEmote, stopPlaying } from '../emotes'
import { itemUrn, thumbnailUrl } from '../marketplaceApi'
import { canRedo, canUndo, getLook, getSavedLooks, isComparing, isModified, isWearing, redo, saveCurrentLook, toggleCompare, undo, wearLook } from '../outfit'
import { isMusicOn, toggleMusic } from '../music'
import { randomLook, rolling } from '../random'
import { setPhotoMode, openShare, postOnX } from '../share'
import { shop } from '../shop'
import { CatalogItem } from '../types'
import { fitsBody, pick } from './ItemGrid'
import { PriceTag } from './Price'
import { Btn, COLORS, hoverEvents, isHovered, PANEL_BG, rarityBg, Text } from './theme'

const PICK_MS = 10000
let pickIndex = 0
let pickSince = 0

function Panel(props: { children?: ReactEcs.JSX.ReactNode }) {
  return (
    <UiEntity
      uiTransform={{ margin: { top: 8 }, padding: 8, flexDirection: 'row', alignItems: 'center', pointerFilter: 'block' }}
      uiBackground={PANEL_BG}
    >
      {props.children}
    </UiEntity>
  )
}

/** One bar with everything you can do while walking around */
function Dock(props: { onOpen: () => void }) {
  const small = { height: 46, fontSize: 15 }
  return (
    <Panel>
      <Btn id="open" label="Avatar Creator" width={190} height={46} fontSize={18} active onClick={props.onOpen} />
      <UiEntity uiTransform={{ width: 2, height: 30, margin: { left: 8, right: 8 } }} uiBackground={{ color: COLORS.line }} />
      <Btn id="hud-random" label={rolling ? '...' : 'Random'} width={94} {...small} onClick={randomLook} />
      <Btn id="hud-undo" label="Undo" width={72} {...small} disabled={!canUndo()} onClick={undo} />
      <Btn id="hud-redo" label="Redo" width={72} {...small} disabled={!canRedo()} onClick={redo} />
      <Btn id="hud-compare" label={isComparing() ? 'After' : 'Before'} width={80} {...small} active={isComparing()}
        disabled={!isModified()} onClick={toggleCompare} />
      <Btn id="hud-save" label="Save" width={70} {...small} onClick={saveCurrentLook} />
      <UiEntity uiTransform={{ width: 2, height: 30, margin: { left: 8, right: 8 } }} uiBackground={{ color: COLORS.line }} />
      <Btn id="hud-photo" label="Photo" width={76} {...small} onClick={() => setPhotoMode(true)} />
      <Btn id="hud-post-x" label="Share on X" width={102} {...small} active onClick={postOnX} />
      <Btn id="hud-share" label="3D links" width={86} {...small} onClick={openShare} />
      <Btn id="hud-music" label={isMusicOn() ? 'Music on' : 'Music off'} width={104} {...small} onClick={toggleMusic} />
    </Panel>
  )
}

/** Saved outfits as one click chips, each showing a few of its items */
function OutfitSlots() {
  if (!getLook()) return null
  const looks = getSavedLooks()
  if (looks.length === 0) return null
  return (
    <Panel>
      {looks.map((look, index) => {
        const id = `hud-slot-${index}`
        return (
          <UiEntity
            key={id}
            uiTransform={{ width: 112, height: 48, margin: { right: 6 }, padding: 4, flexDirection: 'row', alignItems: 'center', borderRadius: 10 }}
            uiBackground={{ color: isHovered(id) ? COLORS.hover : COLORS.surface }}
            onMouseDown={() => wearLook(look)}
            {...hoverEvents(id)}
          >
            {look.items.slice(-3).map((item) => (
              <UiEntity
                key={item.urn}
                uiTransform={{ width: 34, height: 34, margin: { right: 2 } }}
                uiBackground={{ textureMode: 'stretch', texture: { src: thumbnailUrl(itemUrn(item.urn)) } }}
              />
            ))}
          </UiEntity>
        )
      })}
    </Panel>
  )
}

function EmoteBar() {
  const list = barEmotes()
  if (list.length === 0) return null
  return (
    <Panel>
      {list.map((emote) => {
        const id = `quick-${emote.id}`
        const playing = playingEmote() === emote.id
        return (
          <UiEntity
            key={emote.id}
            uiTransform={{ width: 68, height: 68, margin: 4, borderRadius: 12, borderWidth: playing || isPinned(emote.id) ? 3 : 0, borderColor: playing ? COLORS.text : COLORS.accent }}
            uiBackground={{ color: isHovered(id) ? COLORS.hover : COLORS.surface, ...(emote.thumbnail ? { textureMode: 'stretch' as const, texture: { src: emote.thumbnail } } : {}) }}
            uiText={emote.thumbnail ? undefined : { value: emote.name, fontSize: 14, color: COLORS.text, textAlign: 'middle-center' }}
            onMouseDown={() => playEmote(emote.id, emote)}
            {...hoverEvents(id)}
          />
        )
      })}
      <Btn id="quick-stop" label="Stop" width={80} height={56} fontSize={16} onClick={stopPlaying} />
    </Panel>
  )
}

/** A trending item to try on, changing every few seconds while the pointer is elsewhere */
function TodayPick() {
  const items: CatalogItem[] = shop.trending.filter(fitsBody).slice(0, 8)
  if (items.length === 0) return null
  const now = Date.now()
  if (isHovered('today-pick')) pickSince = now
  else if (now - pickSince > PICK_MS) {
    pickIndex++
    pickSince = now
  }
  const item = items[pickIndex % items.length]
  const on = item.kind === 'emote' ? playingEmote() === item.urn : isWearing(item.urn)
  const name = item.name.length > 22 ? `${item.name.slice(0, 20)}..` : item.name
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { top: 20, right: 170 }, width: 320, padding: 12, flexDirection: 'row', alignItems: 'center', pointerFilter: 'block' }}
      uiBackground={PANEL_BG}
      {...hoverEvents('today-pick')}
    >
      <UiEntity uiTransform={{ width: 84, height: 84, margin: { right: 10 }, flexShrink: 0, borderRadius: 10 }}
        uiBackground={rarityBg(item.rarity)}>
        <UiEntity uiTransform={{ width: '100%', height: '100%' }}
          uiBackground={{ textureMode: 'stretch', texture: { src: item.thumbnail } }} />
      </UiEntity>
      <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
        <UiEntity uiTransform={{ height: 20 }} uiText={{ value: 'TRENDING', fontSize: 12, color: COLORS.accent, textAlign: 'middle-left' }} />
        <Text value={`<b>${name}</b>`} size={15} height={24} />
        <PriceTag item={item} size={12} />
        <Btn id="today-try" label={on ? (item.kind === 'emote' ? 'Playing' : 'Take off') : item.kind === 'emote' ? 'Play it' : 'Try it on'}
          width={120} height={32} fontSize={14} active onClick={() => pick(item)} />
      </UiEntity>
    </UiEntity>
  )
}

export function Hud(props: { onOpen: () => void }) {
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}>
      <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: 18 }, width: '100%', flexDirection: 'column', alignItems: 'center' }}>
        <EmoteBar />
        <OutfitSlots />
        <Dock onOpen={props.onOpen} />
      </UiEntity>
      <TodayPick />
    </UiEntity>
  )
}
