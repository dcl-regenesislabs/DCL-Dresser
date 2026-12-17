// How much MANA the player has, on Ethereum and Polygon together. It is a public read.
// Credits can't be shown: that balance is private, and Decentraland's servers reject requests signed by a scene.
import { executeTask } from '@dcl/sdk/ecs'
import { getPlayer } from '@dcl/sdk/src/players'

const MANA_CONTRACTS = [
  { rpc: 'https://rpc.decentraland.org/mainnet', token: '0x0F5D2fB29fb7d3CFeE444a200298f468908cC942' },
  { rpc: 'https://rpc.decentraland.org/polygon', token: '0xA1c57f48F0Deb89f569dFbE6E2B7f46D33606fD4' }
]
const REFRESH_MS = 60000

/** null means not known: still loading, a guest, or the request failed */
export const balance: { mana: number | null } = { mana: null }

let askedAt = 0

async function manaOn(rpc: string, token: string, address: string): Promise<number> {
  const data = '0x70a08231' + address.slice(2).toLowerCase().padStart(64, '0')
  const response = await fetch(rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: token, data }, 'latest'] })
  })
  const result = (await response.json())?.result
  if (typeof result !== 'string' || !/^0x[0-9a-fA-F]+$/.test(result)) throw new Error('no balance')
  return parseInt(result, 16) / 1e18
}

/** Safe to call every frame: it only asks again once a minute */
export function refreshBalance(): void {
  if (Date.now() - askedAt < REFRESH_MS) return
  const player = getPlayer()
  if (!player || player.isGuest || !player.userId.startsWith('0x')) return
  askedAt = Date.now()
  const address = player.userId.toLowerCase()
  executeTask(async () => {
    try {
      // both chains or nothing, so a failed request never shows as a smaller balance
      const amounts = await Promise.all(MANA_CONTRACTS.map((c) => manaOn(c.rpc, c.token, address)))
      balance.mana = amounts[0] + amounts[1]
    } catch (error) {
      console.log('MANA balance failed', error)
    }
  })
}
