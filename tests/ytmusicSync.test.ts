import { describe, expect, it, vi } from 'vitest'

vi.mock('electron-store', () => ({
  default: class MockStore {
    get() {
      return {}
    }
    set() {
      // noop
    }
  }
}))
vi.mock('../electron/main/ipc/handle', () => ({ broadcast: () => undefined }))
vi.mock('../electron/main/services/youtube', () => ({ bestThumbnail: () => undefined, ytNodes: () => ({}) }))
vi.mock('../electron/main/services/store', () => ({
  getHybridPlaylists: () => [],
  getSettings: () => ({ ytmusicSync: false }),
  getStreamOverride: () => undefined,
  onHybridPlaylistsChanged: () => () => undefined,
  saveHybridPlaylists: () => undefined,
  updateSettings: () => undefined
}))

import { mergeThreeWay } from '../electron/main/services/ytmusicSync'

describe('mergeThreeWay', () => {
  it('merges additions from both local and remote while keeping local order first', () => {
    expect(mergeThreeWay(['a', 'b'], ['a', 'b', 'local1'], ['a', 'b', 'remote1'])).toEqual([
      'a',
      'b',
      'local1',
      'remote1'
    ])
  })

  it('propagates removals made on either side', () => {
    // 'a' removed locally, 'c' removed remotely
    expect(mergeThreeWay(['a', 'b', 'c'], ['b', 'c', 'd'], ['a', 'b', 'e'])).toEqual(['b', 'd', 'e'])
  })

  it('deduplicates items added on both sides', () => {
    expect(mergeThreeWay(['a'], ['a', 'x'], ['a', 'x', 'y'])).toEqual(['a', 'x', 'y'])
  })

  it('ignores empty video ids', () => {
    expect(mergeThreeWay(['a', ''], ['a', '', 'b'], ['a', 'c', ''])).toEqual(['a', 'b', 'c'])
  })
})
