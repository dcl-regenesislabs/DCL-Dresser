// People standing in the streets, talking to each other about the street they are in.
// A pair talks while you are near it. To add a conversation, add it to DIALOGS.
import {
  AvatarShape,
  Billboard,
  BillboardMode,
  engine,
  Entity,
  Material,
  MaterialTransparencyMode,
  MeshRenderer,
  TextShape,
  Transform
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { Look } from './types'
import { CENTER } from './vote/layout'

export type ChatStreet = 'gold' | 'trending' | 'emotes' | 'fresh'

/** What is said, and optionally a base emote to do while saying it. The two people take turns. */
type Line = string | [string, string]

const DIALOGS: Record<ChatStreet, Line[][]> = {
  gold: [
    ['I love these old wearables', ['They really are the best', 'clap'], "They don't make them like this anymore"],
    ['Is that from Halloween 2019?', ['The original one!', 'fistpump'], 'Respect.'],
    ['I had this back when we all walked funny', ['We still walk funny', 'shrug']],
    ['My first wearable ever was a MANA hat', 'Do you still have it?', ["I'm never selling it", 'dontsee']],
    ['2019 polygons hit different', 'All twelve of them', ['Every single one is perfect', 'kiss']],
    ['I came here for nostalgia', 'And?', ['I might cry a little', 'cry']],
    ['Back in my day Genesis Plaza was enough', 'You sound a hundred years old', ['In metaverse years I am', 'shrug']],
    ['I sold my Xmas sweater in 2020', "You didn't.", ['I think about it every day', 'cry']],
    ['This jacket is older than my wallet', ['Frame it', 'clap']],
    ['Do you remember the first parties?', 'Twelve people and a DJ', ['Best night of my life', 'dance']],
    ['My grandchildren will inherit these pants', ['As they should', 'raiseHand']],
    ['New wearables have physics now', 'I find that suspicious'],
    ['You can tell an OG by the shoes', 'What do mine say?', ['That you arrived yesterday', 'shrug']],
    ['I refuse to wear anything minted after 2020', "That t-shirt is from last week", ['Do not do this to me', 'dontsee']],
    ['Is it vintage or is it just old?', ['If you have to ask...', 'shrug']],
    ['gm', 'gm', ['We are so early', 'fistpump'], "It's been seven years"],
    ['I bought land in 2018', 'What did you build?', ['A cube.', 'shrug'], 'A great cube.'],
    ['Smell that?', 'Smell what?', ['Vintage polygons', 'kiss']],
    ['I still dream of the loading screen', ['98 percent. Forever.', 'cry']],
    ['Do you remember when emotes were four?', 'Wave, clap, and hope'],
    ['This should be in a museum', ['You should be in a museum', 'shrug']],
    ['I was at the first Music Festival', 'How was it?', ['I lagged through all of it', 'headexplode'], 'Legendary'],
    ['My wallet has archaeological layers', ['Do not dig too deep', 'dontsee']],
    ['They said it was just a jpeg', 'And?', ["It's a glb.", 'raiseHand']],
    ['I miss being confused together', ['We are still confused together', 'clap']],
    ['Would you trade that hat?', 'I would trade my house', ['That is not what I asked', 'shrug'], 'No.'],
    ['Old wearables build character', 'They also clip through it'],
    ['I wore this to a DAO vote', ['Did it pass?', 'raiseHand'], 'The outfit did.']
  ],
  fresh: [
    ['I love trying all the new items', ['So cool to be on fashion', 'clap']],
    ['This dropped like an hour ago', ['And you already have it??', 'headexplode'], 'Obviously.'],
    ['I need to know who made those shoes', 'Click them, it takes you to the creator', ['Oh no. My MANA.', 'cry']],
    ['Is this outfit too much?', ['There is no too much', 'raiseHand'], "You're right. Adding a hat."],
    ['I come here every week to see the new mints', 'Every week?', ['...every day', 'shrug']],
    ["I'm going to win the challenge today", ['Not if I find a better jacket', 'fistpump']],
    ['I just published my first wearable', ['NO WAY. Show me', 'headexplode'], "It's a sock. One sock.", ['Visionary.', 'clap']],
    ['That color is going to be huge', "It's beige", ['Huge.', 'raiseHand']],
    ['I budgeted 10 MANA for today', 'And how is that going?', ['I have a new problem', 'money']],
    ["There's only one left of this", "Then why are you talking to me", ['...I have to go', 'fistpump']],
    ['Are we wearing the same top?', ['One of us has to change', 'dontsee']],
    ['I heard wings are back', 'Wings never left'],
    ['My avatar dresses better than I do', ['I am in pajamas right now', 'shrug']],
    ['Rate my fit', "It's a nine", 'What lost me the point?', ['The crocs', 'cry']],
    ['I want to make wearables too', 'What would you make first?', ['A second sock', 'raiseHand']],
    ['This street was different yesterday', ['That is the best part', 'clap']],
    ['I minted a hat at 3am', 'Is it good?', ['It was at 3am', 'shrug']],
    ['What are you going for today?', 'Astronaut, but divorced', ['I see it', 'clap']],
    ['The creator of this liked my outfit', ['I would never log off again', 'headexplode']],
    ['Legendary or epic?', 'Whichever makes my ex log in', ['Legendary.', 'raiseHand']],
    ['I only wear independent creators', ['Name three', 'shrug'], 'Do not do this to me'],
    ['These shoes glow', 'Why do they glow?', ['Why do yours not', 'fistpump']],
    ['I am entering my maximalist era', 'You have four backpacks on', ['Correct.', 'clap']],
    ['Someone tried on my wearable today', 'And did they buy it?', ['They took it off', 'cry']],
    ["It's called quiet luxury", 'You are on fire. Literally.', ['Quietly.', 'shrug']],
    ['I refreshed the Marketplace 40 times', 'For what?', ['For love', 'kiss']],
    ['Fashion is pain', ['My frame rate agrees', 'cry']],
    ['First one to own it names the trend', ['RUN', 'fistpump']]
  ],
  trending: [
    ['Everyone is wearing this right now', 'So we match?', ['We absolutely match', 'clap']],
    ['Did you vote today?', 'I still have three votes', ['Use one on me. Please.', 'kiss']],
    ['Have you seen the outfit of the day?', ['It should have been me', 'cry']],
    ['I tried on forty outfits today', 'Did you buy any?', ['I bought all of them', 'money']],
    ["What's the theme today?", 'Check the square, it changes every day', ['I was born ready', 'fistpump']],
    ['I only came in for one t-shirt', 'How long ago was that?', ['Three hours', 'shrug']],
    ['I was wearing this before it was trending', ['Of course you were', 'clap']],
    ['I put a banana suit on a pedestal', 'For elegant night?', ['It got eleven votes', 'fistpump']],
    ['Do you think the mannequins get tired?', 'I try not to think about it'],
    ['That guy on the bench has not moved', ['He found inner peace', 'raiseHand']],
    ['I copied an outfit from a passerby', 'Did they notice?', ["They're walking back this way", 'dontsee']],
    ['I vote for anyone with a helmet', 'That is your whole system?', ['It has never failed me', 'shrug']],
    ['My strategy is to wear everything at once', ['A true artist', 'clap']],
    ["If I win today I'm unbearable tomorrow", "You're unbearable today", ['Thank you', 'kiss']],
    ['How do I look?', ['Expensive', 'money'], "It's all try-on", 'Then expensively fake'],
    ['Meet me at the fountain later?', ['In what outfit', 'raiseHand']],
    ['Do you think we are NPCs?', 'No, I have free will', ['I have said that 40 times today', 'headexplode']],
    ['I walk up and down this street all day', 'Why?', ['I have a path', 'shrug']],
    ['Someone keeps clicking on me', ['You have a great outfit', 'clap']],
    ['I voted for myself', "You can't vote for yourself", ['Emotionally, I did', 'raiseHand']],
    ['Third place is still a podium', 'There is no podium for third', ['Let me have this', 'cry']],
    ['What do you do for work?', 'I stand here', ['Living the dream', 'fistpump']],
    ['I saw someone in default clothes', ['We should check on them', 'dontsee']],
    ['Rarity is a state of mind', 'It says unique on the label', ['And I believe it', 'kiss']],
    ['Are you online a lot?', ['I have never once left', 'shrug']],
    ['I came to socialize', 'And?', ['We are doing it. It is going well', 'clap']],
    ['That bench has great reviews', 'Very good hip placement this season'],
    ['Someone adjusted these benches by hand', ['You can feel the care', 'raiseHand']]
  ],
  emotes: [
    [['Wow, check this emote!!', 'dance'], 'Okay I want one'],
    ['How many emotes is too many?', ['There is no such number', 'robot']],
    ['Watch this, I practiced all week', ['...', 'tik'], ['Flawless', 'clap']],
    ['That guy has been dancing since Tuesday', ['A true professional', 'raiseHand']],
    ['I communicate only through emotes now', 'Is that working out?', ['', 'shrug']],
    [['Do the robot with me', 'robot'], ['I thought you would never ask', 'robot']],
    ['I had a job interview in here', 'How did it go?', ['I dabbed by accident', 'dab']],
    [['DANCE BATTLE', 'disco'], ['You are not prepared', 'tektonik']],
    ["I can't stop, I pressed loop", ['Do you need help', 'shrug'], ['No. I am free now', 'dance']],
    ['Someone proposed to me with an emote', 'What did you say?', ['I clapped. It was ambiguous', 'clap']],
    ['I bought a dragon emote', 'What does it do?', ['I become the problem', 'handsair']],
    ['My knees hurt just watching this street', ['Skill issue', 'dance']],
    ['Teach me your ways', 'Press B', ['...incredible', 'headexplode']],
    ['I paid 40 MANA to sit on a cinder block', ['Worth it', 'raiseHand']],
    [['Is anyone watching me?', 'hammer'], 'Everyone.', ['Good.', 'disco']],
    ['This is my cardio', ['Same', 'tektonik']],
    ['I wave at everyone', 'Do they wave back?', ['We do not speak of it', 'cry']],
    [['Watch closely', 'headexplode'], 'Are you okay?', 'That was the emote'],
    ['I only know one dance', ['But I know it deeply', 'robot']],
    ['We should start a crew', 'What would we be called?', ['The Loopers', 'disco'], 'I hate how much I love it'],
    ['My emote wheel is full', ['Then you must choose', 'raiseHand'], 'I cannot'],
    ['I did the money emote at a funeral', 'WHY', ['Muscle memory', 'money']],
    ['Synchronized clap on three', ['Three', 'clap'], ['You said it early', 'shrug']],
    ['Is he dancing or lagging?', ['Art does not answer', 'tik']],
    ['I have transcended walking', 'You are floating', ['Keep up', 'handsair']],
    ['What emote plays at your wedding?', ['Confetti. Obviously.', 'confettipopper']],
    ['My therapist said express myself', ['So anyway', 'tektonik']],
    ['One more and then I log off', 'You said that in October', ['One more.', 'dance']]
  ]
}

/** How far along each street the two pairs stand: both are gaps between the planters */
const PAIRS_AT = [72, 136]
export const TALKERS_PER_STREET = PAIRS_AT.length * 2

const APART = 0.7
const HEAR_WITHIN = 17
const PAUSE_SECONDS = 2.2

interface Pair {
  street: ChatStreet
  middle: Vector3
  people: [Entity, Entity]
  bubbles: [Entity, Entity]
  words: [Entity, Entity]
  backs: [Entity, Entity]
  dialog: number
  line: number
  wait: number
}

function bubble(x: number, z: number): { root: Entity; back: Entity; words: Entity } {
  const root = engine.addEntity()
  Transform.create(root, { position: Vector3.create(x, 2.42, z), scale: Vector3.Zero() })
  Billboard.create(root, { billboardMode: BillboardMode.BM_Y })
  const back = engine.addEntity()
  Transform.create(back, { parent: root })
  MeshRenderer.setPlane(back)
  const src = 'assets/images/ui/bubble.png'
  Material.setPbrMaterial(back, {
    texture: Material.Texture.Common({ src }),
    emissiveTexture: Material.Texture.Common({ src }),
    emissiveColor: Color3.White(),
    emissiveIntensity: 0.2,
    roughness: 1,
    metallic: 0,
    specularIntensity: 0,
    albedoColor: Color4.White(),
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_BLEND
  })
  const words = engine.addEntity()
  Transform.create(words, { parent: root, position: Vector3.create(0, 0, -0.03) })
  TextShape.create(words, { text: '', fontSize: 0.95, textColor: Color4.White() })
  return { root, back, words }
}

/** Breaks a sentence in two once it is too long for one line of the bubble */
function wrap(text: string): string {
  if (text.length <= 23) return text
  const middle = text.length / 2
  let cut = -1
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ' && (cut < 0 || Math.abs(i - middle) < Math.abs(cut - middle))) cut = i
  }
  return cut < 0 ? text : `${text.slice(0, cut)}\n${text.slice(cut + 1)}`
}

let beat = 0

function say(pair: Pair): void {
  const lines = DIALOGS[pair.street][pair.dialog]
  const line = lines[pair.line]
  const [text, emote] = typeof line === 'string' ? [line, ''] : line
  const who = pair.line % 2
  for (const i of [0, 1]) {
    Transform.getMutable(pair.bubbles[i]).scale = i === who && text ? Vector3.One() : Vector3.Zero()
  }
  const wrapped = wrap(text)
  TextShape.getMutable(pair.words[who]).text = wrapped
  // the bubble is only as big as what is in it
  const rows = wrapped.split('\n')
  const longest = Math.max(...rows.map((row) => row.length))
  Transform.getMutable(pair.backs[who]).scale = Vector3.create(0.34 + longest * 0.052, 0.14 + rows.length * 0.13, 1)
  if (emote) {
    const shape = AvatarShape.getMutable(pair.people[who])
    shape.expressionTriggerId = emote
    shape.expressionTriggerTimestamp = ++beat
  }
  pair.wait = 2.6 + text.length * 0.045
}

function hush(pair: Pair): void {
  for (const root of pair.bubbles) Transform.getMutable(root).scale = Vector3.Zero()
}

/** `person` puts a dressed, clickable avatar at a spot and returns it */
export function placeChatter(
  looks: (street: ChatStreet, index: number) => Look,
  person: (id: string, look: Look, position: Vector3, rotation: Quaternion) => Entity
): void {
  const streets: Array<[ChatStreet, (out: number, side: number) => [number, number], number]> = [
    ['gold', (out, side) => [CENTER + side, CENTER + out], 90],
    ['trending', (out, side) => [CENTER - side, CENTER - out], 270],
    ['emotes', (out, side) => [CENTER + out, CENTER - side], 180],
    ['fresh', (out, side) => [CENTER - out, CENTER + side], 0]
  ]
  const pairs: Pair[] = []
  for (const [street, at, yaw] of streets) {
    PAIRS_AT.forEach((out, n) => {
      const spots = [at(out, -APART), at(out, APART)]
      // each faces the other
      const two = spots.map(([x, z], i) =>
        person(`talker-${street}-${n}-${i}`, looks(street, n * 2 + i), Vector3.create(x, 0.05, z), Quaternion.fromEulerDegrees(0, yaw + i * 180, 0))
      )
      const boxes = spots.map(([x, z]) => bubble(x, z))
      const [mx, mz] = at(out, 0)
      pairs.push({
        street,
        middle: Vector3.create(mx, 0, mz),
        people: [two[0], two[1]],
        bubbles: [boxes[0].root, boxes[1].root],
        words: [boxes[0].words, boxes[1].words],
        backs: [boxes[0].back, boxes[1].back],
        // the two pairs in a street start on different conversations
        dialog: (n * Math.floor(DIALOGS[street].length / 2)) % DIALOGS[street].length,
        line: -1,
        wait: 0
      })
    })
  }

  engine.addSystem((dt) => {
    const me = Transform.getOrNull(engine.PlayerEntity)?.position
    if (!me) return
    for (const pair of pairs) {
      if (Vector3.distance(me, pair.middle) > HEAR_WITHIN) {
        if (pair.line >= 0) {
          hush(pair)
          pair.line = -1
          pair.wait = 0
        }
        continue
      }
      pair.wait -= dt
      if (pair.wait > 0) continue
      const lines = DIALOGS[pair.street][pair.dialog]
      if (pair.line + 1 < lines.length) {
        pair.line++
        say(pair)
      } else {
        hush(pair)
        pair.dialog = (pair.dialog + 1) % DIALOGS[pair.street].length
        pair.line = -1
        pair.wait = PAUSE_SECONDS
      }
    }
  })
}
