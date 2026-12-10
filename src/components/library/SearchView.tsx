import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Clock, Link2, LoaderCircle, Search, X } from 'lucide-react'
import type { UnifiedTrack } from '@core/types'
import { parseMusicUrl } from '@core/url'
import { SourceBadge, SourceIcon } from '@/components/ui/SourceBadge'
import { TrackList, TrackListSkeleton } from './TrackList'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { toast } from '@/store/useToastStore'
import { cx } from '@/lib/format'
import { errorText } from '@/lib/util'
import { t, tn } from '@/i18n'

const PLACEHOLDERS = {
  both: t('Songs, artists, or a Spotify / YouTube link'),
  spotify: t('Songs, artists, or a {service} link', { service: 'Spotify' }),
  ytmusic: t('Songs, artists, or a {service} link', { service: 'YouTube Music' })
}

export function SearchView() {
  const search = useLibraryStore((s) => s.search)
  const setQuery = useLibraryStore((s) => s.setSearchQuery)
  const recentSearches = useLibraryStore((s) => s.recentSearches)
  const removeRecentSearch = useLibraryStore((s) => s.removeRecentSearch)
  const clearRecentSearches = useLibraryStore((s) => s.clearRecentSearches)
  const openExternalPlaylist = useLibraryStore((s) => s.openExternalPlaylist)
  const navigate = useLibraryStore((s) => s.navigate)
  const startRadio = usePlayerStore((s) => s.startRadio)
  const providers = useLibraryStore((s) => s.providers)
  const sources = useSettingsStore((s) => s.settings?.searchSources ?? 'both')
  const inputRef = useRef<HTMLInputElement>(null)
  const [openingLink, setOpeningLink] = useState(false)
  const showSpotify = sources !== 'ytmusic'
  const showYt = sources !== 'spotify'

  useEffect(() => inputRef.current?.focus(), [])

  // Search again when the catalogs to show change (in Settings), so a newly shown one isn't empty.
  const sourcesSeen = useRef(sources)
  useEffect(() => {
    if (sourcesSeen.current === sources) return
    sourcesSeen.current = sources
    const { query } = useLibraryStore.getState().search
    if (query.trim()) setQuery(query)
  }, [sources, setQuery])

  const parsedLink = parseMusicUrl(search.query)

  const openLink = async (): Promise<void> => {
    if (!parsedLink || openingLink) return
    setOpeningLink(true)
    try {
      const resolved = await window.electronAPI.library.openUrl(search.query.trim())
      setQuery('')
      if (resolved.kind === 'track') {
        await startRadio(resolved.track, { quiet: true })
      } else if (resolved.kind === 'playlist') {
        const existing = useLibraryStore.getState().playlists.find((p) => p.id === resolved.playlist.id)
        if (existing) navigate({ kind: 'playlist', playlistId: existing.id })
        else openExternalPlaylist(resolved.playlist, resolved.tracks)
        if (resolved.truncated) {
          toast.info(t('Loaded the first 100 tracks — connect Spotify or import a CSV file for larger playlists'))
        }
      } else if (resolved.kind === 'album') {
        navigate({ kind: 'album', ref: resolved.ref })
      }
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setOpeningLink(false)
    }
  }

  const onSubmit = (event: FormEvent): void => {
    event.preventDefault()
    if (parsedLink) void openLink()
  }

  const spotifyDemo = providers.find((p) => p.providerId === 'spotify')?.showingDemo ?? false
  const { results } = search

  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-3xl font-extrabold tracking-tight">{t('Search')}</h1>
      <form onSubmit={onSubmit} className="relative mt-5 max-w-2xl">
        <Search size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-zinc-500" />
        <input
          ref={inputRef}
          type="search"
          value={search.query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={PLACEHOLDERS[sources]}
          aria-label={t('Search')}
          className="h-12 w-full rounded-full bg-white/[0.07] pr-12 pl-11 text-[15px] text-zinc-100 ring-1 ring-white/10 outline-none transition placeholder:text-zinc-500 focus:bg-white/10 focus:ring-white/25 [&::-webkit-search-cancel-button]:hidden"
        />
        {search.loading || openingLink ? (
          <LoaderCircle size={17} className="absolute top-1/2 right-4 -translate-y-1/2 animate-spin text-zinc-500" />
        ) : (
          search.query && (
            <button
              type="button"
              aria-label={t('Clear search')}
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-zinc-500 hover:text-zinc-200"
            >
              <X size={16} />
            </button>
          )
        )}
      </form>
      <SourceChoice />

      {parsedLink ? (
        <div className="mt-6 max-w-2xl rounded-2xl bg-white/[0.05] p-5 ring-1 ring-white/10">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/8 text-zinc-200">
                <Link2 size={18} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SourceBadge source={parsedLink.service} variant="tag" />
                  <span className="text-[14px] font-semibold text-zinc-100">
                    {parsedLink.kind === 'track'
                      ? t('Track link detected')
                      : parsedLink.kind === 'playlist'
                        ? t('Playlist link detected')
                        : t('Album link detected')}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[12.5px] text-zinc-400">
                  {parsedLink.kind === 'track'
                    ? t('Press Enter or click Open to play this track in SpotiTube.')
                    : t('Press Enter or click Open to view it in SpotiTube.')}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={openingLink}
              onClick={() => void openLink()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-zinc-100 px-4 text-[13px] font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-50"
            >
              {openingLink ? <LoaderCircle size={14} className="animate-spin" /> : <ArrowRight size={14} />}
              {parsedLink.kind === 'track' ? t('Play') : t('Open')}
            </button>
          </div>
        </div>
      ) : results ? (
        <div className={cx('mt-8 grid gap-6', showSpotify && showYt ? 'grid-cols-2' : 'max-w-4xl grid-cols-1')}>
          {showSpotify && (
            <ResultColumn
              source="spotify"
              tracks={results.spotify}
              error={results.errors.spotify}
              note={
                spotifyDemo ? t('Showing matches from the sample library — connect Spotify to search its full catalog.') : undefined
              }
              query={search.query}
            />
          )}
          {showYt && <ResultColumn source="ytmusic" tracks={results.ytmusic} error={results.errors.ytmusic} query={search.query} />}
        </div>
      ) : search.loading ? (
        <div className={cx('mt-8 grid gap-6', showSpotify && showYt ? 'grid-cols-2' : 'max-w-4xl grid-cols-1')}>
          {showSpotify && <TrackListSkeleton compact rows={6} label={t('Searching {service}', { service: 'Spotify' })} />}
          {showYt && <TrackListSkeleton compact rows={6} label={t('Searching {service}', { service: 'YouTube Music' })} />}
        </div>
      ) : (
        <>
          {recentSearches.length > 0 && (
            <section aria-label={t('Recent searches')} className="mt-7 max-w-2xl">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  <Clock size={12} /> {t('Recent searches')}
                </h2>
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-[12px] text-zinc-500 transition hover:text-zinc-200"
                >
                  {t('Clear')}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center rounded-full bg-white/[0.06] text-[13px] text-zinc-200 ring-1 ring-white/10 transition hover:bg-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => setQuery(item)}
                      className="py-1.5 pr-1.5 pl-3.5 text-left"
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      aria-label={t('Remove “{query}” from recent searches', { query: item })}
                      onClick={() => removeRecentSearch(item)}
                      className="mr-1 rounded-full p-1 text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            </section>
          )}
          <div className="mt-16 flex flex-col items-center gap-4 text-center text-sm text-zinc-500">
            <div className="flex items-center gap-3 text-zinc-600">
              {showSpotify && <SourceIcon source="spotify" size={26} />}
              {showSpotify && showYt && <span className="h-px w-8 bg-white/10" />}
              {showYt && <SourceIcon source="ytmusic" size={26} />}
            </div>
            <p className="max-w-sm leading-relaxed">
              {showSpotify && showYt
                ? t('Results from both catalogs appear side by side. Add anything to a playlist to mix them.')
                : t('Only {service} results are shown — change that above.', { service: showSpotify ? 'Spotify' : 'YouTube Music' })}
            </p>
          </div>
        </>
      )}
    </div>
  )
}

const SOURCE_CHOICES = [
  { value: 'both', label: t('Both') },
  { value: 'spotify', label: 'Spotify' },
  { value: 'ytmusic', label: 'YouTube Music' }
] as const

/** Which catalogs to search; remembered (it's the same choice as in Settings). */
function SourceChoice() {
  const sources = useSettingsStore((s) => s.settings?.searchSources ?? 'both')
  const update = useSettingsStore((s) => s.update)
  return (
    <div role="radiogroup" aria-label={t('Search in')} className="mt-3 flex items-center gap-1.5 text-[12.5px]">
      {SOURCE_CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          role="radio"
          aria-checked={sources === choice.value}
          onClick={() => void update({ searchSources: choice.value })}
          className={cx(
            'flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-zinc-400 ring-1 ring-white/10 transition duration-150 hover:bg-white/[0.06] hover:text-zinc-100',
            sources === choice.value && 'bg-white/15 text-white ring-white/20'
          )}
        >
          {choice.value !== 'both' && <SourceIcon source={choice.value} size={13} />}
          {choice.label}
        </button>
      ))}
    </div>
  )
}

interface ResultColumnProps {
  source: 'spotify' | 'ytmusic'
  tracks: UnifiedTrack[]
  error?: string
  note?: string
  query: string
}

function ResultColumn({ source, tracks, error, note, query }: ResultColumnProps) {
  const startRadio = usePlayerStore((s) => s.startRadio)
  return (
    <section aria-label={t('{service} results', { service: source === 'spotify' ? 'Spotify' : 'YouTube Music' })} className="min-w-0">
      <header className="mb-3 flex items-center gap-2.5">
        <SourceBadge source={source} />
        <span className="text-[13px] text-zinc-500 tabular-nums">{tn(tracks.length, '{n} result', '{n} results')}</span>
      </header>
      {note && <p className="mb-3 rounded-lg bg-white/[0.04] px-3 py-2 text-[12px] text-zinc-400">{note}</p>}
      {error && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-[12px] text-red-300">{error}</p>}
      {tracks.length ? (
        <TrackList
          compact
          tracks={tracks}
          context={{ label: t('“{query}” on {service}', { query, service: source === 'spotify' ? 'Spotify' : 'YT Music' }) }}
          // A search result plays as a radio: the song, then music like it, not the other results.
          onPlayTrack={(track) => void startRadio(track, { quiet: true })}
        />
      ) : (
        !error && <p className="py-8 text-center text-[13px] text-zinc-500">{t('No matches.')}</p>
      )}
    </section>
  )
}
