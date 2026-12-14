import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowDownUp, ArrowLeft, Check, ChevronDown, Download, Ellipsis, ListEnd, ListPlus, LocateFixed, Pencil, Search, Shuffle, Trash } from 'lucide-react'
import { Artwork } from '@/components/ui/Artwork'
import { PlayButton } from '@/components/ui/PlayButton'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { Button, IconButton } from '@/components/ui/IconButton'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/Menu'
import { TrackList, TrackListSkeleton, type TrackListHandle } from './TrackList'
import { AddToHybridMenu } from './AddToHybridMenu'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { toast } from '@/store/useToastStore'
import { cx, formatTotalDuration, formatTrackCount } from '@/lib/format'
import { errorText } from '@/lib/util'
import { filterAndSortTracks, readPlaylistSort, TRACK_SORT_LABELS, writePlaylistSort, type TrackSort } from '@/lib/trackFilter'
import { t } from '@/i18n'

export function PlaylistView({ playlistId }: { playlistId: string }) {
  const playlist = useLibraryStore((s) => s.playlists.find((p) => p.id === playlistId) ?? s.externalPlaylists[playlistId])
  const isExternal = useLibraryStore((s) => !s.playlists.some((p) => p.id === playlistId) && !!s.externalPlaylists[playlistId])
  const state = useLibraryStore((s) => s.tracks[playlistId])
  const loadTracks = useLibraryStore((s) => s.loadTracks)
  const back = useLibraryStore((s) => s.back)
  const createHybrid = useLibraryStore((s) => s.createHybrid)
  const navigate = useLibraryStore((s) => s.navigate)
  const renameHybrid = useLibraryStore((s) => s.renameHybrid)
  const deleteHybrid = useLibraryStore((s) => s.deleteHybrid)
  const reorderHybridTrack = useLibraryStore((s) => s.reorderHybridTrack)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const shuffleOn = usePlayerStore((s) => s.shuffle)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const addToQueue = usePlayerStore((s) => s.addToQueue)

  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [name, setName] = useState('')

  // (Re)load whenever the cache entry is missing — e.g. after a hybrid edit invalidated it.
  useEffect(() => {
    if (!state) void loadTracks(playlistId)
  }, [state, playlistId, loadTracks])

  const allTracks = useMemo(() => state?.tracks ?? [], [state])
  const totalMs = useMemo(() => allTracks.reduce((sum, t) => sum + t.durationMs, 0), [allTracks])
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<TrackSort>(() => readPlaylistSort(playlistId))
  const newestFirstByDefault = playlist?.sourcePlaylistId === 'liked' || playlist?.sourcePlaylistId === 'LM'
  const showAddedAt = useMemo(() => allTracks.some((track) => track.addedAt !== undefined), [allTracks])
  // What you see is what plays: the filtered, sorted list drives play, shuffle and queueing.
  const tracks = useMemo(
    () => filterAndSortTracks(allTracks, query, sort, { newestFirstByDefault }),
    [allTracks, query, sort, newestFirstByDefault]
  )
  const currentId = usePlayerStore((s) => s.current?.id)
  const playingIndex = useMemo(() => (currentId ? tracks.findIndex((t) => t.id === currentId) : -1), [currentId, tracks])
  const playingHere = playingIndex >= 0
  const listRef = useRef<TrackListHandle>(null)

  // Brings the playing row into view and focuses it, so Enter replays it and arrows move on from there.
  const jumpToPlaying = (): void => {
    if (playingIndex >= 0) listRef.current?.scrollToIndex(playingIndex)
  }

  if (!playlist) return null
  const isHybrid = playlist.source === 'hybrid'
  const context = { playlistId, label: playlist.name }

  const play = (shuffle: boolean): void => {
    if (!tracks.length) return
    if (shuffle !== shuffleOn) toggleShuffle()
    const start = shuffle ? Math.floor(Math.random() * tracks.length) : 0
    void playQueue(tracks, start, context)
  }

  const changeSort = (next: TrackSort): void => {
    setSort(next)
    writePlaylistSort(playlistId, next)
  }

  const submitRename = (event: FormEvent): void => {
    event.preventDefault()
    setRenaming(false)
    if (name.trim() && name.trim() !== playlist.name) void renameHybrid(playlistId, name)
  }

  const exportAs = async (format: 'json' | 'm3u'): Promise<void> => {
    try {
      const result = await window.electronAPI.hybrid.exportPlaylists(playlistId, format)
      if (result.saved) toast.success(t('Playlist exported'))
    } catch (error) {
      toast.error(errorText(error))
    }
  }

  const accent =
    playlist.source === 'spotify' ? 'from-spotify/25' : playlist.source === 'ytmusic' ? 'from-ytmusic/20' : 'from-spotify/15 via-ytmusic/10'

  return (
    <div className="pb-10">
      <header className={`relative bg-gradient-to-b ${accent} to-transparent px-8 pt-5 pb-6`}>
        <IconButton label={t('Back')} size="sm" onClick={back} className="mb-4 bg-black/30">
          <ArrowLeft size={16} />
        </IconButton>
        <div className="flex items-end gap-6">
          <Artwork src={playlist.artworkUrl} alt={playlist.name} rounded="xl" className="size-48 shrink-0 shadow-2xl shadow-black/60" />
          <div className="min-w-0 pb-1">
            <div className="flex items-center gap-2 text-[12px] font-semibold tracking-wider text-zinc-300 uppercase">
              {t('Playlist')} <SourceBadge source={playlist.source} />
              {playlist.isDemo && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-zinc-300 normal-case">{t('Sample')}</span>}
            </div>
            {renaming ? (
              <form onSubmit={submitRename} className="mt-2">
                <input
                  autoFocus
                  value={name}
                  maxLength={100}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={submitRename}
                  onKeyDown={(e) => e.key === 'Escape' && setRenaming(false)}
                  aria-label={t('Playlist name')}
                  className="w-full max-w-xl rounded-lg bg-black/40 px-3 py-1 text-5xl font-extrabold tracking-tight text-zinc-50 ring-1 ring-white/20 outline-none"
                />
              </form>
            ) : (
              <h1 className="mt-2 line-clamp-2 text-5xl font-extrabold tracking-tight text-zinc-50">{playlist.name}</h1>
            )}
            {playlist.description && <p className="mt-3 line-clamp-2 max-w-2xl text-[13px] text-zinc-400">{playlist.description}</p>}
            <p className="mt-2 text-[13px] text-zinc-400">
              {playlist.owner && <span className="font-semibold text-zinc-200">{playlist.owner}</span>}
              {playlist.owner && ' · '}
              {formatTrackCount(state && !state.loading ? allTracks.length : playlist.trackCount)}
              {totalMs > 0 && `, ${formatTotalDuration(totalMs)}`}
            </p>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 px-8 py-4">
        <PlayButton label={t('Play')} disabled={!tracks.length} onClick={() => play(false)} />
        <Button variant="secondary" disabled={!tracks.length} onClick={() => play(true)}>
          <Shuffle size={15} /> {t('Shuffle')}
        </Button>
        <Button variant="ghost" disabled={!tracks.length} onClick={() => void addToQueue(tracks)}>
          <ListEnd size={15} /> {t('Add to queue')}
        </Button>
        {isExternal && allTracks.length > 0 && (
          <Button
            variant="secondary"
            onClick={() =>
              void createHybrid(playlist.name, allTracks).then(
                (created) => created && navigate({ kind: 'playlist', playlistId: created.id })
              )
            }
          >
            <ListPlus size={15} /> {t('Save to My playlists')}
          </Button>
        )}
        {!isHybrid && tracks.length > 0 && (
          <AddToHybridMenu
            tracks={tracks}
            trigger={({ ref, onClick }) => (
              <Button variant="ghost" ref={ref} onClick={onClick}>
                <ListPlus size={15} /> {t('Add all to a playlist')}
              </Button>
            )}
          />
        )}
        {isHybrid && (
          <>
            <IconButton
              label={t('More options')}
              ref={setMenuAnchor}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Ellipsis size={18} />
            </IconButton>
            <Menu anchor={menuAnchor} open={menuOpen} onClose={() => setMenuOpen(false)} align="start">
              <MenuItem
                icon={<Pencil size={14} />}
                onSelect={() => {
                  setMenuOpen(false)
                  setName(playlist.name)
                  setRenaming(true)
                }}
              >
                {t('Rename')}
              </MenuItem>
              <MenuItem
                icon={<Download size={14} />}
                onSelect={() => {
                  setMenuOpen(false)
                  void exportAs('json')
                }}
              >
                {t('Export as JSON')}
              </MenuItem>
              <MenuItem
                icon={<Download size={14} />}
                onSelect={() => {
                  setMenuOpen(false)
                  void exportAs('m3u')
                }}
              >
                {t('Export as M3U')}
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                danger
                icon={<Trash size={14} />}
                onSelect={() => {
                  setMenuOpen(false)
                  setConfirmDelete(true)
                }}
              >
                {t('Delete playlist')}
              </MenuItem>
            </Menu>
            <ConfirmDialog
              open={confirmDelete}
              title={t('Delete playlist?')}
              confirmLabel={t('Delete')}
              onConfirm={() => deleteHybrid(playlistId)}
              onClose={() => setConfirmDelete(false)}
            >
              {t('“{name}” and its {count} will be removed from SpotiTube. The tracks themselves stay on Spotify and YouTube Music.', {
                name: playlist.name,
                count: formatTrackCount(playlist.trackCount)
              })}
            </ConfirmDialog>
          </>
        )}
        {allTracks.length > 1 && (
          <div className="ml-auto flex items-center gap-2">
            {playingHere && tracks.length > 12 && (
              <IconButton label={t('Jump to the playing track')} size="sm" onClick={jumpToPlaying}>
                <LocateFixed size={15} />
              </IconButton>
            )}
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
                placeholder={t('Find in playlist')}
                aria-label={t('Find in playlist')}
                data-playlist-filter
                className="h-8 w-52 rounded-full bg-white/[0.06] pr-3 pl-8 text-[12.5px] text-zinc-100 ring-1 ring-white/10 outline-none placeholder:text-zinc-500 focus:bg-white/10 focus:ring-white/25 [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
            <SortMenu sort={sort} onChange={changeSort} />
          </div>
        )}
      </div>

      <div className="px-5">
        {state?.loading && !allTracks.length ? (
          <TrackListSkeleton />
        ) : state?.error ? (
          <div className="mx-3 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/25">
            {t('Could not load tracks: {error}', { error: state.error })}
            <Button size="sm" variant="danger" className="ml-3" onClick={() => void loadTracks(playlistId, true)}>
              {t('Retry')}
            </Button>
          </div>
        ) : tracks.length ? (
          <TrackList
            listRef={listRef}
            tracks={tracks}
            context={context}
            hybridPlaylistId={isHybrid ? playlistId : undefined}
            showAddedAt={showAddedAt}
            onReorder={isHybrid && !query.trim() && sort === 'custom' ? (from, to) => void reorderHybridTrack(playlistId, from, to) : undefined}
          />
        ) : allTracks.length ? (
          <p className="px-3 py-12 text-center text-sm text-zinc-500">
            {t('No tracks match “{query}”.', { query })}{' '}
            <button type="button" onClick={() => setQuery('')} className="text-zinc-300 underline underline-offset-2">
              {t('Clear search')}
            </button>
          </p>
        ) : (
          <p className="px-3 py-12 text-center text-sm text-zinc-500">
            {isHybrid
              ? t('This playlist is empty. Find songs in Search or any playlist, then click + next to a song to add it here.')
              : t('This playlist is empty.')}
          </p>
        )}
      </div>
    </div>
  )
}

/** The sort picker: a pill like the search field next to it, opening the app's own menu. */
function SortMenu({ sort, onChange }: { sort: TrackSort; onChange: (sort: TrackSort) => void }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-label={t('Sort tracks')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'flex h-8 items-center gap-1.5 rounded-full pr-2.5 pl-3 text-[12.5px] ring-1 transition-colors',
          open || sort !== 'custom'
            ? 'bg-white/10 text-zinc-100 ring-white/20'
            : 'bg-white/[0.06] text-zinc-300 ring-white/10 hover:bg-white/10 hover:text-zinc-100'
        )}
      >
        <ArrowDownUp size={13} className={sort === 'custom' ? 'text-zinc-500' : 'text-spotify'} />
        {t(TRACK_SORT_LABELS[sort])}
        <ChevronDown size={13} className={cx('text-zinc-500 transition-transform', open && 'rotate-180')} />
      </button>
      <Menu anchor={anchor} open={open} onClose={() => setOpen(false)} className="w-56">
        <MenuLabel>{t('Sort by')}</MenuLabel>
        {(Object.keys(TRACK_SORT_LABELS) as TrackSort[]).map((key) => (
          <MenuItem
            key={key}
            icon={key === sort ? <Check size={14} className="text-spotify" /> : <span />}
            onSelect={() => {
              setOpen(false)
              onChange(key)
            }}
          >
            {t(TRACK_SORT_LABELS[key])}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
