import type { SearchSources } from '@core/ipc'
import { useSettingsStore } from '@/store/useSettingsStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { cx } from '@/lib/format'
import { Card, Row, SettingToggle } from './parts'

const SEARCH_CHOICES: { value: SearchSources; label: string }[] = [
  { value: 'both', label: 'Both' },
  { value: 'spotify', label: 'Spotify only' },
  { value: 'ytmusic', label: 'YouTube only' }
]

/* ── Playback ────────────────────────────────────────────────────────── */

export function PlaybackTab() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setAutoplayEnabled = usePlayerStore((s) => s.setAutoplayEnabled)
  const playlists = useLibraryStore((s) => s.playlists)
  if (!settings) return null

  // Hearts can go into any of your own SpotiTube playlists; the built-in Liked songs is the default.
  const ownPlaylists = playlists.filter((p) => p.providerId === 'hybrid' && p.sourcePlaylistId !== 'liked')
  const likesTarget = ownPlaylists.some((p) => p.sourcePlaylistId === settings.likesPlaylistId) ? settings.likesPlaylistId : ''

  return (
    <>
      <Card title="What plays">
        <SettingToggle
          label="Autoplay similar songs"
          description="When your queue runs out, keep going with songs like the last one. Your own queue always plays first."
          checked={settings.autoplay}
          onChange={(v) => void setAutoplayEnabled(v)}
        />
        <SettingToggle
          label="Resume where you left off"
          description="When SpotiTube opens, bring back your queue and the song you were on, paused at the same moment."
          checked={settings.restoreSession}
          onChange={(v) => void update({ restoreSession: v })}
        />
      </Card>
      <Card title="Your library">
        <Row
          label="Hearts go to"
          description="The playlist a song lands in when you tap ♥. Pick one of your own playlists so no separate Liked songs playlist is made."
        >
          <select
            aria-label="Hearts go to"
            value={likesTarget}
            onChange={(e) => void update({ likesPlaylistId: e.target.value })}
            className="h-9 max-w-[220px] rounded-lg bg-black/30 px-2.5 text-[13px] text-zinc-100 ring-1 ring-white/10 outline-none focus:ring-white/30"
          >
            <option value="">Liked songs</option>
            {ownPlaylists.map((p) => (
              <option key={p.id} value={p.sourcePlaylistId}>
                {p.name}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Search shows" description="Hide the results from the service you don't use.">
          <div role="radiogroup" aria-label="Search shows" className="flex rounded-full bg-white/[0.06] p-0.5 text-[12.5px]">
            {SEARCH_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={settings.searchSources === choice.value}
                onClick={() => void update({ searchSources: choice.value })}
                className={cx(
                  'rounded-full px-3 py-1.5 font-medium whitespace-nowrap text-zinc-400 transition duration-150 hover:text-zinc-100',
                  settings.searchSources === choice.value && 'bg-white/15 text-white shadow-sm'
                )}
              >
                {choice.label}
              </button>
            ))}
          </div>
        </Row>
      </Card>
      <Card title="Sound">
        <SettingToggle
          label="Smooth fades"
          description="Fade the music in and out briefly when you skip, pause or resume, instead of cutting it off."
          checked={settings.smoothFades}
          onChange={(v) => void update({ smoothFades: v })}
        />
        <SettingToggle
          label="Play a stand-in when a song can't be found"
          description="If no version of a song can be streamed (for example offline), play a short generated preview instead of skipping it."
          checked={settings.syntheticFallback}
          onChange={(v) => void update({ syntheticFallback: v })}
        />
      </Card>
    </>
  )
}
