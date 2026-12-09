import type { Dictionary } from '../index'
import { cozy } from './cozy'
import { library } from './library'
import { main } from './main'
import { player } from './player'
import { settings } from './settings'

/**
 * Polish. Each area of the app keeps its strings in its own file; they are merged here.
 * Keys are the exact English texts used in the code.
 */
const parts: Dictionary[] = [library, player, settings, cozy, main]

export const pl: Dictionary = {
  text: Object.assign({}, ...parts.map((p) => p.text)),
  plural: Object.assign({}, ...parts.map((p) => p.plural))
}
