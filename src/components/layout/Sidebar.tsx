import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Compass, GripVertical, History, Keyboard, Library, Link2, Plus, RadioTower, RefreshCw, Search, Settings, Sparkles } from 'lucide-react'
import type { UnifiedPlaylist, UnifiedTrack } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { UpdateBanner } from './UpdateBanner'
import { EmbedDockSlot, useSidebarDockFit } from '@/components/player/EmbedSlots'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { TRACK_DRAG_MIME } from '@/components/library/TrackList'
import { PLAYLIST_DRAG_MIME } from '@/lib/playlistOrder'
import { useLibraryStore, type LibraryFilter } from '@/store/useLibraryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { seasonYear, useRecapStore } from '@/store/useRecapStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { EqualizerBars } from '@/components/ui/EqualizerBars'
import { cx, formatTrackCount } from '@/lib/format'
import { t } from '@/i18n'

const FILTERS: { id: Exclude<LibraryFilter, 'split'>; label: string }[] = [
  { id: 'all', label: t('All') },
  { id: 'spotify', label: 'Spotify' },
  { id: 'ytmusic', label: 'YT Music' }
]

export function Sidebar() {
  const playlists = useLibraryStore((s) => s.playlists)
  const loading = useLibraryStore((s) => s.loading)
  const loadLibrary = useLibraryStore((s) => s.loadLibrary)
  const view = useLibraryStore((s) => s.view)
  const navigate = useLibraryStore((s) => s.navigate)
  const createHybrid = useLibraryStore((s) => s.createHybrid)
  const providers = useLibraryStore((s) => s.providers)
  const openSettings = useSettingsStore((s) => s.setSettingsOpen)
  const openShortcuts = useSettingsStore((s) => s.setShortcutsOpen)
  const openImportLink = useSettingsStore((s) => s.setImportLinkOpen)
  const playingPlaylistId = usePlayerStore((s) => s.context?.playlistId)

  const asideRef = useRef<HTMLElement>(null)
  useSidebarDockFit(asideRef)

  const [filter, setFilter] = useState<Exclude<LibraryFilter, 'split'>>('all')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')

  // Hybrid playlists stay visible under every filter: they mix both sources.
  const visible = playlists.filter((p) => filter === 'all' || p.source === filter || p.source === 'hybrid')

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const trimmed = name.trim()
    setCreating(false)
    setName('')
    if (!trimmed) return
    const playlist = await createHybrid(trimmed)
    if (playlist) navigate({ kind: 'playlist', playlistId: playlist.id })
  }

  return (
    <aside ref={asideRef} aria-label={t('Sidebar')} className="flex w-64 shrink-0 flex-col border-r border-white/5 bg-black/20">
      <nav className="space-y-0.5 p-3">
        <NavButton icon={<Library size={18} />} active={view.kind === 'library'} onClick={() => navigate({ kind: 'library' })}>
          {t('Library')}
        </NavButton>
        <NavButton icon={<Search size={18} />} active={view.kind === 'search'} onClick={() => navigate({ kind: 'search' })}>
          {t('Search')}
        </NavButton>
        <NavButton icon={<Compass size={18} />} active={view.kind === 'discover'} onClick={() => navigate({ kind: 'discover' })}>
          {t('Discover')}
        </NavButton>
        <NavButton icon={<RadioTower size={18} />} active={view.kind === 'radio'} onClick={() => navigate({ kind: 'radio' })}>
          {t('Radio')}
        </NavButton>
        <NavButton icon={<History size={18} />} active={view.kind === 'history'} onClick={() => navigate({ kind: 'history' })}>
          {t('Recently played')}
        </NavButton>
        <RecapButton />
      </nav>

      <div className="flex items-center justify-between px-5 pt-2 pb-2">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">{t('Playlists')}</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={loading}
            aria-label={t('Refresh playlists')}
            title={t('Refresh playlists')}
            onClick={() => void loadLibrary()}
            className="flex size-7 items-center justify-center rounded-full text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={13} className={cx(loading && 'animate-spin')} />
          </button>
          <button
            type="button"
            aria-label={t('Import from link')}
            title={t('Import playlist from link')}
            onClick={() => openImportLink(true)}
            className="flex size-7 items-center justify-center rounded-full text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200 active:scale-95"
          >
            <Link2 size={15} />
          </button>
          <button
            type="button"
            aria-label={t('New playlist')}
            title={t('New playlist')}
            onClick={() => setCreating(true)}
            className="flex size-7 items-center justify-center rounded-full text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200 active:scale-95"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      <div role="tablist" aria-label={t('Playlist source')} className="flex gap-1 px-4 pb-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cx(
              'rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors',
              filter === f.id
                ? f.id === 'spotify'
                  ? 'bg-spotify/20 text-spotify'
                  : f.id === 'ytmusic'
                    ? 'bg-ytmusic/20 text-ytmusic-text'
                    : 'bg-white/12 text-zinc-100'
                : 'text-zinc-500 hover:bg-white/6 hover:text-zinc-300'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {creating && (
        <form onSubmit={submit} className="px-3 pb-2">
          <input
            autoFocus
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => !name.trim() && setCreating(false)}
            onKeyDown={(e) => e.key === 'Escape' && setCreating(false)}
            placeholder={t('New playlist')}
            aria-label={t('New playlist name')}
            className="h-8 w-full rounded-md bg-black/40 px-2.5 text-[13px] ring-1 ring-white/15 outline-none placeholder:text-zinc-600 focus:ring-white/30"
          />
        </form>
      )}

      <ul data-sidebar-list="" className="min-h-0 flex-1 space-y-px overflow-y-auto px-2 pb-3">
        {visible.map((p) => (
          <SidebarPlaylist
            key={p.id}
            playlist={p}
            active={view.kind === 'playlist' && view.playlistId === p.id}
            playing={playingPlaylistId === p.id}
            onClick={() => navigate({ kind: 'playlist', playlistId: p.id })}
          />
        ))}
      </ul>

      <EmbedDockSlot />
      <UpdateBanner />
      <footer className="flex items-center gap-1.5 border-t border-white/5 px-3 py-3">
        <button
          type="button"
          onClick={() => openSettings(true)}
          className="flex flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-zinc-400 transition hover:bg-white/6 hover:text-zinc-100"
        >
          <Settings size={17} /> {t('Settings')}
        </button>
        <button
          type="button"
          aria-label={t('Keyboard shortcuts')}
          title={t('{label} ({shortcut})', { label: t('Keyboard shortcuts'), shortcut: '?' })}
          onClick={() => openShortcuts(true)}
          className="flex size-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/6 hover:text-zinc-200"
        >
          <Keyboard size={15} />
        </button>
        {providers
          .filter((p) => p.providerId !== 'hybrid')
          .map((p) => (
            <span
              key={p.providerId}
              title={t(p.authenticated ? '{service}: connected' : '{service}: sample library', {
                service: p.providerId === 'spotify' ? 'Spotify' : 'YouTube Music'
              })}
              className={cx('rounded-full', !p.authenticated && 'opacity-40 grayscale')}
            >
              <SourceBadge source={p.providerId} variant="dot" />
            </span>
          ))}
      </footer>
    </aside>
  )
}

/** In December (and January, for the year before) the year's Recap gets its own entry. */
function RecapButton() {
  const years = useRecapStore((s) => s.years)
  const loadYears = useRecapStore((s) => s.loadYears)
  const openRecap = useRecapStore((s) => s.openRecap)
  const year = seasonYear()

  useEffect(() => {
    if (year !== null) void loadYears()
  }, [year, loadYears])

  if (year === null || !years.includes(year)) return null
  return (
    <button
      type="button"
      onClick={() => void openRecap(year)}
      className="group mt-2 flex w-full items-center gap-3 rounded-lg bg-gradient-to-r from-fuchsia-600/80 via-purple-600/80 to-indigo-600/80 px-3 py-2 text-[14px] font-bold text-white shadow-lg shadow-purple-900/30 transition hover:brightness-115 active:scale-[0.98]"
    >
      <Sparkles size={18} className="transition-transform duration-200 group-hover:rotate-12" />
      {t('Your {year} Recap', { year })}
    </button>
  )
}

function NavButton({ icon, active, onClick, children }: { icon: React.ReactNode; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-semibold transition-colors duration-150',
        active ? 'bg-white/10 text-zinc-50' : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-100'
      )}
    >
      <span className="transition-transform duration-200 ease-out group-hover:scale-110 group-active:scale-95">{icon}</span>
      {children}
    </button>
  )
}

function SidebarPlaylist({ playlist, active, playing, onClick }: { playlist: UnifiedPlaylist; active: boolean; playing: boolean; onClick: () => void }) {
  // Only the playing playlist listens to the transport, so the rest don't re-render on play/pause.
  const audible = useAudioEngineStore((s) => playing && s.transport.isPlaying)
  const addToHybrid = useLibraryStore((s) => s.addToHybrid)
  const reorderPlaylist = useLibraryStore((s) => s.reorderPlaylist)
  const [trackDrop, setTrackDrop] = useState(false)
  const [reorderDrop, setReorderDrop] = useState<'before' | 'after' | null>(null)
  const [dragging, setDragging] = useState(false)
  const canDropTrack = playlist.source === 'hybrid'

  const onDragStart = (event: DragEvent<HTMLLIElement>): void => {
    event.dataTransfer.setData(PLAYLIST_DRAG_MIME, playlist.id)
    event.dataTransfer.effectAllowed = 'move'
    setDragging(true)
  }

  const onDragOver = (event: DragEvent<HTMLLIElement>): void => {
    if (event.dataTransfer.types.includes(PLAYLIST_DRAG_MIME)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      const rect = event.currentTarget.getBoundingClientRect()
      const side = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
      if (reorderDrop !== side) setReorderDrop(side)
      if (trackDrop) setTrackDrop(false)
      return
    }
    if (canDropTrack && event.dataTransfer.types.includes(TRACK_DRAG_MIME)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
      if (!trackDrop) setTrackDrop(true)
    }
  }

  const onDragLeave = (event: DragEvent<HTMLLIElement>): void => {
    // Ignore transitions between children of the same <li>.
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setTrackDrop(false)
    setReorderDrop(null)
  }

  const onDrop = (event: DragEvent<HTMLLIElement>): void => {
    const side = reorderDrop
    setTrackDrop(false)
    setReorderDrop(null)

    const draggedPlaylistId = event.dataTransfer.getData(PLAYLIST_DRAG_MIME)
    if (draggedPlaylistId) {
      event.preventDefault()
      if (draggedPlaylistId !== playlist.id) reorderPlaylist(draggedPlaylistId, playlist.id, side ?? 'before')
      return
    }

    if (!canDropTrack) return
    const raw = event.dataTransfer.getData(TRACK_DRAG_MIME)
    if (!raw) return
    event.preventDefault()
    try {
      const track = JSON.parse(raw) as UnifiedTrack
      if (track?.id) void addToHybrid(playlist.id, [track])
    } catch {
      // Ignore malformed drag payload.
    }
  }

  return (
    <li
      draggable
      onDragStart={onDragStart}
      onDragEnd={() => {
        setDragging(false)
        setReorderDrop(null)
      }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cx(
        'relative rounded-lg transition-opacity',
        dragging && 'opacity-40',
        reorderDrop === 'before' && 'before:pointer-events-none before:absolute before:inset-x-2 before:top-0 before:h-0.5 before:rounded-full before:bg-spotify',
        reorderDrop === 'after' && 'after:pointer-events-none after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-spotify'
      )}
    >
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        className={cx(
          'group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-150',
          trackDrop ? 'bg-spotify/15 ring-1 ring-spotify' : active ? 'bg-white/10' : 'hover:bg-white/6'
        )}
      >
        <Artwork
          src={playlist.artworkUrl}
          alt=""
          className="size-9 shrink-0 transition duration-200 ease-out group-hover:scale-[1.07] group-hover:shadow-md group-hover:shadow-black/50"
        />
        <span className="min-w-0 flex-1">
          <span className={cx('block truncate text-[13px] font-medium', playing ? 'text-spotify' : 'text-zinc-200')}>
            {playlist.name}
          </span>
          <span className="flex items-center gap-1.5 text-[11.5px] text-zinc-500">
            <SourceBadge source={playlist.source} variant="tag" />
            <span className="truncate">{formatTrackCount(playlist.trackCount)}</span>
          </span>
        </span>
        {playing ? (
          <EqualizerBars playing={audible} className="mr-1 shrink-0 text-spotify" />
        ) : (
          <GripVertical size={14} className="shrink-0 text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
        )}
      </button>
    </li>
  )
}
