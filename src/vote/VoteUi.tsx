// The daily challenge on screen: the card that walks you through it, how it works,
// and the details of one outfit (a pedestal in the square, or a mannequin in the street).
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { itemUrn, thumbnailUrl } from '../marketplaceApi'
import { getLook, isWearing, toggleItem, wearLook } from '../outfit'
import { browseItem } from '../ui'
import { openMarketplace } from '../ui/ItemGrid'
import { Btn, COLORS, hoverEvents, isHovered, PANEL_BG, Text } from '../ui/theme'
import { Look } from '../types'
import { challengeFor, dayOf, timeLeft } from './challenges'
import { contest } from './client'
import { VOTES_PER_DAY } from './shared'

const FACE = ['eyes', 'eyebrows', 'mouth', 'facial_hair']

/** How close you have to be to a free pedestal to use it from the card */
const PLACE_DISTANCE = 7

function plural(n: number): string {
  return `${n} ${n === 1 ? 'vote' : 'votes'}`
}

function Line(props: { height?: number }) {
  return <UiEntity uiTransform={{ width: '100%', height: 1, margin: { top: props.height ?? 10, bottom: 10 } }} uiBackground={{ color: COLORS.line }} />
}

function Actions(props: { onDressUp: () => void }) {
  const mine = contest.mySpot()
  const step = contest.step()
  const wide = { width: '100%' as const, height: 46, fontSize: 17 }

  if (!contest.isLive()) return <Text value="Connecting to the challenge server..." size={13} muted center height={46} />
  if (mine >= 0) {
    const spot = contest.spot(mine)
    const place = contest.top().findIndex((s) => s.index === mine) + 1
    return (
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'column' }}>
        <Text value={`<b>You're in!</b>  #${place} with ${plural(spot.votes)}`} size={15} center height={30} />
        <Btn id="ch-mine" label="See my outfit" {...wide} onClick={() => contest.open(mine)} />
      </UiEntity>
    )
  }
  if (step === 'dressing') {
    return (
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'column' }}>
        <Text value="<b>Step 1 of 2: dress for the theme</b>" size={14} center height={28} />
        <Btn id="ch-dress" label="Open Avatar Creator" {...wide} onClick={props.onDressUp} />
        <Btn id="ch-ready" label="I'm ready, show me a spot" {...wide} active onClick={() => contest.setStep('placing')} />
        <Btn id="ch-leave" label="Not now" width="100%" height={34} fontSize={13} onClick={() => contest.setStep('idle')} />
      </UiEntity>
    )
  }
  if (step === 'placing') {
    const target = contest.target()
    const distance = target >= 0 ? contest.distanceTo(target) : Infinity
    const near = distance < PLACE_DISTANCE
    return (
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'column' }}>
        <Text value="<b>Step 2 of 2: place your outfit</b>" size={14} center height={28} />
        <Text value={target < 0 ? 'Every pedestal is taken today' : near ? 'This one is yours if you want it' : `Follow the red arrows  (${Math.round(distance)} m)`} size={13} muted center height={26} />
        <Btn id="ch-place" label={near ? 'Place my outfit here' : 'Walk to the pedestal'} {...wide} active={near} disabled={!near}
          onClick={() => contest.promote(target)} />
        <Btn id="ch-back" label="Back" width="100%" height={34} fontSize={13} onClick={() => contest.setStep('dressing')} />
      </UiEntity>
    )
  }
  return <Btn id="ch-join" label="Join the challenge" {...wide} active onClick={() => contest.setStep('dressing')} />
}

function Challenge(props: { onDressUp: () => void }) {
  const theme = challengeFor(contest.day() || dayOf(Date.now()))
  const top = contest.top().slice(0, 3)
  const winner = contest.winner()
  const left = contest.votesLeft()
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { top: 150, right: 170 }, width: 320, padding: 20, flexDirection: 'column', pointerFilter: 'block' }}
      uiBackground={PANEL_BG}
    >
      <UiEntity uiTransform={{ width: '100%', height: 30, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <UiEntity uiTransform={{ height: 30 }}
          uiText={{ value: "<b>TODAY'S CHALLENGE</b>", fontSize: 12, color: COLORS.accent, textAlign: 'middle-left' }} />
        <Btn id="ch-how" label="How it works" width={110} height={28} fontSize={12} onClick={() => contest.explain(true)} />
      </UiEntity>
      <Text value={`<b>${theme.title}</b>`} size={24} height={38} />
      <Text value={theme.hint} size={13} muted height={22} />
      <Text value={`Ends in ${timeLeft(Date.now())}   |   ${plural(left)} left`} size={12} muted height={26} />
      <Line height={6} />
      <Actions onDressUp={props.onDressUp} />
      {contest.isLive() ? (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column' }}>
          <Line height={12} />
          <UiEntity uiTransform={{ width: '100%', height: 20 }}
            uiText={{ value: '<b>LEADERBOARD</b>', fontSize: 12, color: COLORS.muted, textAlign: 'middle-left' }} />
          {top.length === 0 ? (
            <Text value="No outfits yet. Be the first." size={13} muted height={30} />
          ) : (
            top.map((spot, place) => {
              const id = `top-${spot.index}`
              return (
                <UiEntity
                  key={id}
                  uiTransform={{ width: '100%', height: 36, margin: { top: 5 }, padding: { left: 12, right: 12 }, flexDirection: 'row', justifyContent: 'space-between', borderRadius: 12 }}
                  uiBackground={{ color: isHovered(id) ? COLORS.hover : COLORS.surface }}
                  onMouseDown={() => contest.open(spot.index)}
                  {...hoverEvents(id)}
                >
                  <UiEntity uiTransform={{ height: 36 }} uiText={{ value: `<b>${place + 1}</b>   ${spot.name}`, fontSize: 14, color: COLORS.text, textAlign: 'middle-left' }} />
                  <UiEntity uiTransform={{ height: 36 }} uiText={{ value: plural(spot.votes), fontSize: 12, color: COLORS.muted, textAlign: 'middle-right' }} />
                </UiEntity>
              )
            })
          )}
          {winner.name ? <Text value={`Last winner: ${winner.name}`} size={12} muted height={28} /> : null}
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}

function tryOn(look: Look): void {
  const mine = getLook()
  if (!mine) return
  // keep the player's own face
  const face = mine.items.filter((i) => i.category && FACE.includes(i.category))
  wearLook({ ...look, items: [...face, ...look.items.filter((i) => !i.category || !FACE.includes(i.category))] })
  contest.close()
}

const sheet = { positionType: 'absolute' as const, position: { top: 150, right: 510 }, width: 470, padding: 22, flexDirection: 'column' as const, pointerFilter: 'block' as const }

function Header(props: { title: string; onClose: () => void }) {
  return (
    <UiEntity uiTransform={{ width: '100%', height: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <UiEntity uiTransform={{ height: 44 }}
        uiText={{ value: `<b>${props.title}</b>`, fontSize: 22, color: COLORS.text, textAlign: 'middle-left' }} />
      <Btn id="sheet-close" label="X" width={40} onClick={props.onClose} />
    </UiEntity>
  )
}

function Items(props: { look: Look }) {
  const items = props.look.items.filter((i) => !i.category || !FACE.includes(i.category)).slice(0, 7)
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column' }}>
      {items.map((item) => {
        const id = `sheet-item-${item.urn}`
        const worn = isWearing(item.urn)
        // base wearables aren't on the Marketplace, so there is no page for them
        const listed = !!item.marketPath
        return (
          <UiEntity
            key={item.urn}
            uiTransform={{ width: '100%', height: 58, margin: { top: 6 }, padding: 5, flexDirection: 'row', alignItems: 'center', borderRadius: 12 }}
            uiBackground={{ color: COLORS.surface }}
          >
            <UiEntity
              uiTransform={{ flexGrow: 1, height: 48, flexDirection: 'row', alignItems: 'center', borderRadius: 10 }}
              uiBackground={{ color: listed && isHovered(id) ? COLORS.hover : COLORS.clear }}
              onMouseDown={() => {
                if (listed) browseItem(item)
              }}
              {...hoverEvents(id)}
            >
              <UiEntity uiTransform={{ width: 46, height: 46, margin: { right: 10 }, flexShrink: 0, borderRadius: 8 }}
                uiBackground={{ textureMode: 'stretch', texture: { src: thumbnailUrl(itemUrn(item.urn)) } }} />
              <UiEntity uiTransform={{ flexGrow: 1, height: 48, flexDirection: 'column', justifyContent: 'center' }}>
                <Text value={item.name.length > 26 ? `${item.name.slice(0, 24)}..` : item.name} size={14} height={22} />
                {listed ? <Text value="View in Avatar Creator" size={11} muted height={17} /> : null}
              </UiEntity>
            </UiEntity>
            <Btn id={`sheet-try-${item.urn}`} label={worn ? 'Take off' : 'Try'} width={worn ? 84 : 58} height={34} fontSize={13}
              active={!worn} onClick={() => toggleItem(item)} />
            {listed ? (
              <Btn id={`sheet-buy-${item.urn}`} label={item.forSale === false ? 'VIEW' : 'BUY'} width={56} height={34} fontSize={13} onClick={() => openMarketplace(item.marketPath!)} />
            ) : null}
          </UiEntity>
        )
      })}
    </UiEntity>
  )
}

function SpotSheet(props: { index: number }) {
  const spot = contest.spot(props.index)
  if (!spot.owner || !spot.look) {
    const inAlready = contest.mySpot() >= 0
    return (
      <UiEntity uiTransform={sheet} uiBackground={PANEL_BG}>
        <Header title="Free pedestal" onClose={contest.close} />
        <Text value={inAlready ? 'You already have an outfit up today.' : "Put what you're wearing now up for today's challenge."} size={14} muted height={32} />
        {inAlready ? null : (
          <UiEntity uiTransform={{ width: '100%', margin: { top: 12 } }}>
            <Btn id="sheet-place" label="Place my outfit here" width="100%" height={48} fontSize={17} active onClick={() => contest.promote(props.index)} />
          </UiEntity>
        )}
      </UiEntity>
    )
  }
  const look = spot.look
  const isMine = spot.owner === contest.me()
  const voted = contest.hasVoted(spot.owner)
  return (
    <UiEntity uiTransform={sheet} uiBackground={PANEL_BG}>
      <Header title={spot.name} onClose={contest.close} />
      <Text value={`${plural(spot.votes)} today`} size={14} muted height={28} />
      <Items look={look} />
      <UiEntity uiTransform={{ width: '100%', height: 50, margin: { top: 16 }, flexDirection: 'row', justifyContent: 'center' }}>
        <Btn id="sheet-vote" label={voted ? 'Voted' : 'Vote'} width={180} height={46} fontSize={18} active={!voted}
          disabled={voted} onClick={() => contest.vote(props.index)} />
        {isMine ? (
          <Btn id="sheet-down" label="Take down" width={150} height={46} onClick={() => contest.takeDown(props.index)} />
        ) : (
          <Btn id="sheet-try" label="Try it on" width={150} height={46} onClick={() => tryOn(look)} />
        )}
      </UiEntity>
    </UiEntity>
  )
}

const DISPLAY_TITLES = {
  gold: ['Old but Gold', 'Some of the first wearables in Decentraland. Not all are for sale.'],
  fresh: ['Fresh outfit', 'Made of the newest pieces on the Marketplace.'],
  trending: ['Trending outfit', 'Made of pieces that are selling right now.']
}

function DisplaySheet(props: { look: Look }) {
  const [title, about] = DISPLAY_TITLES[props.look.street ?? 'trending']
  return (
    <UiEntity uiTransform={sheet} uiBackground={PANEL_BG}>
      <Header title={title} onClose={contest.close} />
      <Text value={about} size={12} muted height={28} />
      <Items look={props.look} />
      <UiEntity uiTransform={{ width: '100%', margin: { top: 16 } }}>
        <Btn id="display-try" label="Try the whole outfit" width="100%" height={46} fontSize={18} active onClick={() => tryOn(props.look)} />
      </UiEntity>
    </UiEntity>
  )
}

function HowItWorks() {
  const steps: Array<[string, string]> = [
    ['Check the theme', 'A new one every day, the same for everyone'],
    ['Dress for it', 'Use anything from the Avatar Creator, owned or not'],
    ['Place your outfit', 'Follow the arrows to a free pedestal. One outfit per player per day'],
    ['Get votes', `Everyone has ${VOTES_PER_DAY} votes a day. You can't vote for yourself`],
    ['Win', 'At midnight UTC the top outfit goes on the golden pedestal for a day']
  ]
  return (
    <UiEntity uiTransform={{ ...sheet, width: 470 }} uiBackground={PANEL_BG}>
      <Header title="How the challenge works" onClose={() => contest.explain(false)} />
      {steps.map(([title, text], index) => (
        <UiEntity key={title} uiTransform={{ width: '100%', height: 66, margin: { top: 8 }, padding: 10, flexDirection: 'row', alignItems: 'center', borderRadius: 14 }}
          uiBackground={{ color: COLORS.surface }}>
          <UiEntity uiTransform={{ width: 38, height: 38, margin: { right: 12 }, flexShrink: 0, borderRadius: 19 }}
            uiBackground={{ color: COLORS.accent }}
            uiText={{ value: `<b>${index + 1}</b>`, fontSize: 17, color: COLORS.text, textAlign: 'middle-center' }} />
          <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
            <Text value={`<b>${title}</b>`} size={16} height={24} />
            <Text value={text} size={12} muted height={22} />
          </UiEntity>
        </UiEntity>
      ))}
    </UiEntity>
  )
}

export function VoteUi(props: { onDressUp: () => void }) {
  const selected = contest.selected()
  const display = contest.display()
  const message = contest.message()
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}>
      <Challenge onDressUp={props.onDressUp} />
      {contest.isExplaining() ? <HowItWorks /> : display ? <DisplaySheet look={display} /> : selected >= 0 ? <SpotSheet index={selected} /> : null}
      {message ? (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 30 }, width: '100%', justifyContent: 'center' }}>
          <UiEntity uiTransform={{ height: 48, padding: { left: 24, right: 24 }, borderRadius: 24 }}
            uiBackground={{ color: COLORS.accent }}
            uiText={{ value: message, fontSize: 17, color: COLORS.text, textAlign: 'middle-center' }} />
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}
