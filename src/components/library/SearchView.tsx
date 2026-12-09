import { useEffect, useRef } from 'react'
import { LoaderCircle, Search, X } from 'lucide-react'
import type { UnifiedTrack } from '@core/types'
import { SourceBadge, SourceIcon } from '@/components/ui/SourceBadge'
import { TrackList, TrackListSkeleton } from './TrackList'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { cx } from '@/lib/format'
import { t, tn } from '@/i18n'

const PLACEHOLDERS = {
  both: t('Songs and artists on Spotify and YouTube Music'),
  spotify: t('Songs and artists on {service}', { service: 'Spotify' }),
  ytmusic: t('Songs and artists on {service}', { service: 'YouTube Music' })
}

export function SearchView() {
  const search = useLibraryStore((s) => s.search)
  const setQuery = useLibraryStore((s) => s.setSearchQuery)
  const providers = useLibraryStore((s) => s.providers)
  const sources = useSettingsStore((s) => s.settings?.searchSources ?? 'both')
  const inputRef = useRef<HTMLInputElement>(null)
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

  const spotifyDemo = providers.find((p) => p.providerId === 'spotify')?.showingDemo ?? false
  const { results } = search

  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-3xl font-extrabold tracking-tight">{t('Search')}</h1>
      <div className="relative mt-5 max-w-2xl">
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
        {search.loading ? (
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
      </div>
      <SourceChoice />

      {results ? (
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
        <div className="mt-20 flex flex-col items-center gap-4 text-center text-sm text-zinc-500">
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
