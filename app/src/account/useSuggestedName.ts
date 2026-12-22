import { useGameStore } from '../game/store'
import { useAccountStore } from './accountStore'

/** What to fill in as nickname: the player's own name, else their username ('You' is the unnamed default). */
export function useSuggestedName(): string {
  const name = useGameStore((s) => s.player.name)
  const username = useAccountStore((s) => s.account?.username)
  return name !== 'You' ? name : (username ?? '').slice(0, 14)
}
