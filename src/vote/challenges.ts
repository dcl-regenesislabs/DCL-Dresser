// One theme per day, the same for everyone. Voters are the judges.
export interface Challenge {
  title: string
  hint: string
}

const CHALLENGES: Challenge[] = [
  { title: 'Main villain', hint: 'You are the final boss' },
  { title: 'All in one color', hint: 'Pick a color and commit, head to toe' },
  { title: 'First date', hint: 'Make a good impression' },
  { title: 'Cyberpunk', hint: 'Neon, chrome and bad decisions' },
  { title: 'Broke but stylish', hint: 'Best fit using the cheapest items' },
  { title: 'Festival season', hint: 'Dressed for three days of music' },
  { title: 'Fantasy quest', hint: 'Knights, mages, forest things' },
  { title: 'CEO of the metaverse', hint: 'You have a meeting at 9' },
  { title: 'Streetwear', hint: 'Hoodies, sneakers, attitude' },
  { title: 'From the future', hint: 'What people wear in 2126' },
  { title: 'Total degen', hint: 'You just got liquidated and you look great' },
  { title: 'Beach day', hint: 'Sun is out' },
  { title: 'Haunted', hint: 'Something is off about you' },
  { title: 'Old money', hint: 'Quiet, expensive, smug' },
  { title: 'Animal energy', hint: 'Fur, ears, tails, scales' },
  { title: 'Winter drip', hint: 'Cold outside, hot fit' },
  { title: 'Video game NPC', hint: 'You have one quest to give' },
  { title: 'Rockstar', hint: 'Sold out show tonight' },
  { title: 'Space crew', hint: 'Ready for launch' },
  { title: 'Fashion disaster', hint: 'The worst outfit wins' },
  { title: 'Freestyle', hint: 'No rules today' }
]

const DAY_MS = 86400000

export function dayOf(time: number): number {
  return Math.floor(time / DAY_MS)
}

export function challengeFor(day: number): Challenge {
  return CHALLENGES[day % CHALLENGES.length]
}

/** "5h 12m" until the next UTC midnight */
export function timeLeft(time: number): string {
  const minutes = Math.ceil((DAY_MS - (time % DAY_MS)) / 60000)
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
