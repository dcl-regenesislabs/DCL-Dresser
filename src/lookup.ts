// Looks up the outfit of any player, online or not, from their public profile
import { executeTask } from '@dcl/sdk/ecs'
import { creatorName, describeWearables, fetchProfiles, findNameAddresses, loadAllCreators } from './marketplaceApi'
import { OtherPlayer } from './sharedLooks'

export const lookup = {
  query: '',
  results: [] as OtherPlayer[],
  loading: false,
  error: ''
}

let request = 0
const ADDRESS = /^0x[0-9a-f]{40}$/i

/** Finds wallets from a wallet address, a Decentraland NAME, or the name of a known creator */
async function findAddresses(text: string): Promise<string[]> {
  if (ADDRESS.test(text)) return [text.toLowerCase()]
  const lower = text.toLowerCase()
  const [creators, owners] = await Promise.all([
    loadAllCreators().catch(() => []),
    findNameAddresses(text).catch(() => [] as string[])
  ])
  const byName = creators.filter((c) => creatorName(c.address).toLowerCase().includes(lower)).map((c) => c.address)
  return [...new Set([...owners, ...byName])].slice(0, 12)
}

export function searchPlayers(text: string): void {
  const query = text.trim()
  const mine = ++request
  lookup.query = query
  lookup.results = []
  lookup.error = ''
  lookup.loading = query !== ''
  if (!query) return
  executeTask(async () => {
    try {
      const addresses = await findAddresses(query)
      const profiles = await fetchProfiles(addresses)
      if (mine !== request) return
      lookup.results = profiles.map((p) => ({ address: p.address, name: p.name, look: p.look, styled: false }))
      for (const p of profiles) void describeWearables(p.look.items)
    } catch (error) {
      if (mine !== request) return
      console.error('[lookup] failed', error)
      lookup.error = 'Could not reach Decentraland.'
    }
    if (mine === request) lookup.loading = false
  })
}
