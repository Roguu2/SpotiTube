import type { SearchSources } from '@core/ipc'
import { useSettingsStore } from '@/store/useSettingsStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { cx } from '@/lib/format'
import { t } from '@/i18n'
import { Card, Row, SettingToggle } from './parts'

const SEARCH_CHOICES: { value: SearchSources; label: () => string }[] = [
  { value: 'both', label: () => t('Both') },
  { value: 'spotify', label: () => t('Spotify only') },
  { value: 'ytmusic', label: () => t('YouTube only') }
]

/* ── Playback ────────────────────────────────────────────────────────── */

export function PlaybackTab() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setAutoplayEnabled = usePlayerStore((s) => s.setAutoplayEnabled)
  const playlists = useLibraryStore((s) => s.playlists)
  if (!settings) return null

  // Hearts can go into any playlist you can add to: your own, or one in a connected Spotify / YouTube Music account.
  const real = playlists.filter((p) => !p.isDemo)
  const groups = [
    { label: 'SpotiTube', items: real.filter((p) => p.providerId === 'hybrid' && p.sourcePlaylistId !== 'liked') },
    { label: 'Spotify', items: real.filter((p) => p.providerId === 'spotify' && (p.editable || p.sourcePlaylistId === 'liked')) },
    { label: 'YouTube Music', items: real.filter((p) => p.providerId === 'ytmusic' && (p.editable || p.sourcePlaylistId === 'LM')) }
  ].filter((g) => g.items.length > 0)
  // Before 0.20 the setting held a bare SpotiTube playlist id.
  const savedTarget = settings.likesPlaylistId.includes(':') || !settings.likesPlaylistId ? settings.likesPlaylistId : `hybrid:${settings.likesPlaylistId}`
  const likesTarget = groups.some((g) => g.items.some((p) => p.id === savedTarget)) ? savedTarget : ''

  return (
    <>
      <Card title={t('What plays')}>
        <SettingToggle
          label={t('Autoplay similar songs')}
          description={t('When your queue runs out, keep going with songs like the last one. Your own queue always plays first.')}
          checked={settings.autoplay}
          onChange={(v) => void setAutoplayEnabled(v)}
        />
        <SettingToggle
          label={t('Resume where you left off')}
          description={t('When SpotiTube opens, bring back your queue and the song you were on, paused at the same moment.')}
          checked={settings.restoreSession}
          onChange={(v) => void update({ restoreSession: v })}
        />
      </Card>
      <Card title={t('Your library')}>
        <Row
          label={t('Hearts go to')}
          description={t(
            "The playlist a song lands in when you tap ♥: one of yours, or one in your Spotify or YouTube Music account. A song that playlist can't take (a YouTube song in a Spotify playlist) goes to Liked songs. Spotify connected before 0.20? Reconnect it once to allow this."
          )}
        >
          <select
            aria-label={t('Hearts go to')}
            value={likesTarget}
            onChange={(e) => void update({ likesPlaylistId: e.target.value })}
            className="h-9 max-w-[220px] rounded-lg bg-black/30 px-2.5 text-[13px] text-zinc-100 ring-1 ring-white/10 outline-none focus:ring-white/30"
          >
            <option value="">{t('Liked songs')}</option>
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.items.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Row>
        <Row label={t('Search shows')} description={t("Hide the results from the service you don't use.")}>
          <div role="radiogroup" aria-label={t('Search shows')} className="flex rounded-full bg-white/[0.06] p-0.5 text-[12.5px]">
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
                {choice.label()}
              </button>
            ))}
          </div>
        </Row>
      </Card>
      <Card title={t('Sound')}>
        <SettingToggle
          label={t('Smooth fades')}
          description={t('Fade the music in and out briefly when you skip, pause or resume, instead of cutting it off.')}
          checked={settings.smoothFades}
          onChange={(v) => void update({ smoothFades: v })}
        />
        <SettingToggle
          label={t("Play a stand-in when a song can't be found")}
          description={t(
            "If no version of a song can be streamed (for example offline), play a short generated preview instead of skipping it."
          )}
          checked={settings.syntheticFallback}
          onChange={(v) => void update({ syntheticFallback: v })}
        />
      </Card>
    </>
  )
}
