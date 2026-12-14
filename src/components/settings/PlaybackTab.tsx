import { useState } from 'react'
import { Check, ChevronDown, Heart } from 'lucide-react'
import type { SearchSources } from '@core/ipc'
import type { UnifiedPlaylist } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { Menu, MenuLabel, MenuSeparator } from '@/components/ui/Menu'
import { useSettingsStore } from '@/store/useSettingsStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { cx, formatTrackCount } from '@/lib/format'
import { t } from '@/i18n'
import { Card, Row, SettingToggle } from './parts'

const SEARCH_CHOICES: { value: SearchSources; label: () => string }[] = [
  { value: 'both', label: () => t('Both') },
  { value: 'spotify', label: () => t('Spotify only') },
  { value: 'ytmusic', label: () => t('YouTube only') }
]

interface PlaylistGroup {
  label: string
  dotClass: string
  items: UnifiedPlaylist[]
}

/* ── Playback ────────────────────────────────────────────────────────── */

export function PlaybackTab() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setAutoplayEnabled = usePlayerStore((s) => s.setAutoplayEnabled)
  const playlists = useLibraryStore((s) => s.playlists)
  if (!settings) return null

  // Hearts can go into any playlist you can add to: your own, or one in a connected Spotify / YouTube Music account.
  const real = playlists.filter((p) => !p.isDemo)
  const groups: PlaylistGroup[] = [
    { label: 'SpotiTube', dotClass: 'bg-zinc-400', items: real.filter((p) => p.providerId === 'hybrid' && p.sourcePlaylistId !== 'liked') },
    { label: 'Spotify', dotClass: 'bg-spotify', items: real.filter((p) => p.providerId === 'spotify' && (p.editable || p.sourcePlaylistId === 'liked')) },
    { label: 'YouTube Music', dotClass: 'bg-ytmusic', items: real.filter((p) => p.providerId === 'ytmusic' && (p.editable || p.sourcePlaylistId === 'LM')) }
  ].filter((g) => g.items.length > 0)
  // Before 0.20 the setting held a bare SpotiTube playlist id.
  const savedTarget = settings.likesPlaylistId.includes(':') || !settings.likesPlaylistId ? settings.likesPlaylistId : `hybrid:${settings.likesPlaylistId}`
  const selectedPlaylist = groups.flatMap((g) => g.items).find((p) => p.id === savedTarget) ?? null
  const likesTarget = selectedPlaylist ? selectedPlaylist.id : ''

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
          <LikesTargetPicker
            value={likesTarget}
            selected={selectedPlaylist}
            groups={groups}
            onChange={(nextId) => void update({ likesPlaylistId: nextId })}
          />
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

function PlaylistThumb({ playlist, size = 'sm' }: { playlist: UnifiedPlaylist | null; size?: 'sm' | 'md' }) {
  const dim = size === 'md' ? 'size-6' : 'size-5'
  const iconSize = size === 'md' ? 12 : 11
  const isSpotifyLiked = playlist?.providerId === 'spotify' && playlist.sourcePlaylistId === 'liked'
  const isYtLiked = playlist?.providerId === 'ytmusic' && playlist.sourcePlaylistId === 'LM'

  if (!playlist || isSpotifyLiked || isYtLiked) {
    const tone = isYtLiked
      ? 'from-ytmusic/30 to-rose-500/20 text-ytmusic ring-ytmusic/30'
      : 'from-spotify/30 to-emerald-500/20 text-spotify ring-spotify/30'
    return (
      <span className={cx('flex shrink-0 items-center justify-center rounded-md bg-gradient-to-br ring-1', dim, tone)}>
        <Heart size={iconSize} className="fill-current" />
      </span>
    )
  }

  return <Artwork src={playlist.artworkUrl} alt="" rounded="md" className={cx('shrink-0', dim)} />
}

/** Custom glass dropdown for choosing which playlist receives hearted tracks. */
function LikesTargetPicker({
  value,
  selected,
  groups,
  onChange
}: {
  value: string
  selected: UnifiedPlaylist | null
  groups: PlaylistGroup[]
  onChange: (nextId: string) => void
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)

  const select = (nextId: string): void => {
    setOpen(false)
    if (nextId !== value) onChange(nextId)
  }

  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-label={t('Hearts go to')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'flex h-9 w-[230px] items-center gap-2.5 rounded-xl bg-white/[0.06] px-2.5 text-left text-[13px] text-zinc-100 ring-1 transition-all duration-150 outline-none focus-visible:ring-white/30',
          open
            ? 'bg-white/[0.11] ring-white/25 shadow-lg shadow-black/30'
            : 'ring-white/10 hover:bg-white/[0.09] hover:ring-white/20'
        )}
      >
        <PlaylistThumb playlist={selected} />
        <span className="min-w-0 flex-1 truncate font-medium">{selected ? selected.name : t('Liked songs')}</span>
        <ChevronDown size={14} className={cx('shrink-0 text-zinc-400 transition-transform duration-150', open && 'rotate-180 text-zinc-200')} />
      </button>

      <Menu anchor={anchor} open={open} onClose={() => setOpen(false)} align="end" className="max-h-80 w-72 overflow-y-auto">
        <button
          type="button"
          role="menuitem"
          onClick={() => select('')}
          className={cx(
            'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] outline-none transition duration-150',
            value === ''
              ? 'bg-white/[0.09] text-white'
              : 'text-zinc-200 hover:bg-white/[0.07] focus-visible:bg-white/[0.07]'
          )}
        >
          <PlaylistThumb playlist={null} size="md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{t('Liked songs')}</span>
            <span className="block truncate text-[11px] text-zinc-500">SpotiTube</span>
          </span>
          {value === '' && <Check size={14} className="shrink-0 text-spotify" />}
        </button>

        {groups.map((group) => (
          <div key={group.label}>
            <MenuSeparator />
            <MenuLabel>
              <span className="inline-flex items-center gap-1.5">
                <span className={cx('size-1.5 rounded-full', group.dotClass)} />
                {group.label}
              </span>
            </MenuLabel>
            {group.items.map((p) => {
              const active = p.id === value
              return (
                <button
                  key={p.id}
                  type="button"
                  role="menuitem"
                  onClick={() => select(p.id)}
                  className={cx(
                    'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] outline-none transition duration-150',
                    active
                      ? 'bg-white/[0.09] text-white'
                      : 'text-zinc-200 hover:bg-white/[0.07] focus-visible:bg-white/[0.07]'
                  )}
                >
                  <PlaylistThumb playlist={p} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    {p.trackCount > 0 && <span className="block truncate text-[11px] text-zinc-500">{formatTrackCount(p.trackCount)}</span>}
                  </span>
                  {active && <Check size={14} className="shrink-0 text-spotify" />}
                </button>
              )
            })}
          </div>
        ))}
      </Menu>
    </>
  )
}
